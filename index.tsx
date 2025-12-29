import React, { useState, useRef, useCallback } from 'react';
import { Upload, Download, RefreshCw, X, Image as ImageIcon, CheckCircle2, AlertCircle, Sparkles } from 'lucide-react';

interface CompressionStats {
  originalSize: number;
  compressedSize: number;
  reduction: number;
  newDimensions: string;
}

type Unit = 'KB' | 'MB';

export default function App() {
  const [file, setFile] = useState<File | null>(null);
  const [previewOriginal, setPreviewOriginal] = useState<string | null>(null);
  const [compressedImage, setCompressedImage] = useState<string | null>(null);
  const [isCompressing, setIsCompressing] = useState<boolean>(false);
  const [targetSize, setTargetSize] = useState<number>(500);
  const [targetUnit, setTargetUnit] = useState<Unit>('KB');
  const [error, setError] = useState<string>('');
  const [compressionStats, setCompressionStats] = useState<CompressionStats | null>(null);
  const dropZoneRef = useRef<HTMLDivElement>(null);

  // Helper to format bytes to human readable string
  const formatBytes = (bytes: number, decimals: number = 2): string => {
    if (bytes === 0) return '0 Bytes';
    const k = 1024;
    const dm = decimals < 0 ? 0 : decimals;
    const sizes = ['Bytes', 'KB', 'MB', 'GB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return parseFloat((bytes / Math.pow(k, i)).toFixed(dm)) + ' ' + sizes[i];
  };

  // Handle file selection
  const handleFileChange = (selectedFile: File | undefined) => {
    setError('');
    setCompressedImage(null);
    setCompressionStats(null);
    
    if (selectedFile && selectedFile.type.startsWith('image/')) {
      setFile(selectedFile);
      const reader = new FileReader();
      reader.onload = (e) => setPreviewOriginal(e.target?.result as string);
      reader.readAsDataURL(selectedFile);
    } else {
      setError('Please upload a valid image file (JPG, PNG, WebP).');
    }
  };

  const onDrop = useCallback((e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
    const files = e.dataTransfer.files;
    if (files && files.length > 0) {
      handleFileChange(files[0]);
    }
  }, []);

  const onDragOver = useCallback((e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
  }, []);

  // Core Compression Logic
  const compressImage = async () => {
    if (!file || !previewOriginal) return;
    setIsCompressing(true);
    setError('');
    
    // Calculate target bytes
    const targetBytes = targetUnit === 'MB' ? targetSize * 1024 * 1024 : targetSize * 1024;

    try {
      const img = new Image();
      img.src = previewOriginal;
      
      await new Promise<void>((resolve) => {
        img.onload = () => resolve();
      });

      const canvas = document.createElement('canvas');
      let width = img.width;
      let height = img.height;
      const ctx = canvas.getContext('2d');

      if (!ctx) throw new Error("Could not get canvas context");
      
      canvas.width = width;
      canvas.height = height;
      ctx.drawImage(img, 0, 0, width, height);

      let minQuality = 0.01;
      let maxQuality = 1.0;
      let quality = 0.9;
      let attempt = 0;
      let resultBlob: Blob | null = null;
      let resultDataUrl: string = '';
      
      // Binary search algorithm for quality
      // If quality drops too low, we start scaling dimensions
      while (attempt < 20) {
        resultDataUrl = canvas.toDataURL('image/jpeg', quality);
        const res = await fetch(resultDataUrl);
        resultBlob = await res.blob();

        // Close enough (within 5%) or already smaller than target at high quality
        if (Math.abs(resultBlob.size - targetBytes) < targetBytes * 0.05 || (resultBlob.size < targetBytes && quality > 0.9)) {
          break;
        }

        if (resultBlob.size > targetBytes) {
          maxQuality = quality;
          quality = (minQuality + maxQuality) / 2;
        } else {
          minQuality = quality;
          quality = (minQuality + maxQuality) / 2;
        }

        // If quality is getting too low and size is still huge, scale down dimensions
        if (quality < 0.1 && resultBlob.size > targetBytes) {
            width *= 0.9;
            height *= 0.9;
            canvas.width = width;
            canvas.height = height;
            ctx.drawImage(img, 0, 0, width, height);
            // Reset quality search for new dimensions
            minQuality = 0.01;
            maxQuality = 1.0;
            quality = 0.5;
        }

        attempt++;
      }

      if (resultBlob) {
        setCompressedImage(resultDataUrl);
        setCompressionStats({
          originalSize: file.size,
          compressedSize: resultBlob.size,
          reduction: Math.round(((file.size - resultBlob.size) / file.size) * 100),
          newDimensions: `${Math.round(width)} x ${Math.round(height)}`
        });
      }

    } catch (err) {
      console.error(err);
      setError('An error occurred during compression.');
    } finally {
      setIsCompressing(false);
    }
  };

  const handleDownload = () => {
    if (!compressedImage || !file) return;
    const link = document.createElement('a');
    link.href = compressedImage;
    link.download = `compressed-${file.name.split('.')[0]}.jpg`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  return (
    <div className="min-h-screen bg-slate-50 text-slate-800 font-sans selection:bg-indigo-100 selection:text-indigo-700 pb-12">
      
      {/* Navbar */}
      <nav className="w-full bg-white/80 backdrop-blur-md border-b border-slate-200 sticky top-0 z-50">
        <div className="max-w-5xl mx-auto px-6 h-16 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <div className="bg-indigo-600 p-1.5 rounded-lg">
              <Sparkles className="w-5 h-5 text-white" />
            </div>
            <span className="text-xl font-bold bg-clip-text text-transparent bg-gradient-to-r from-indigo-600 to-violet-600">
              PixelPurge
            </span>
          </div>
          <a href="#" className="text-sm font-medium text-slate-500 hover:text-indigo-600 transition-colors">
            About
          </a>
        </div>
      </nav>

      <main className="max-w-5xl mx-auto px-6 pt-12">
        
        {/* Hero Header */}
        <div className="text-center mb-12 max-w-2xl mx-auto">
          <h1 className="text-4xl md:text-5xl font-extrabold text-slate-900 tracking-tight mb-4">
            Shrink Images, <br className="hidden md:block" />
            <span className="text-indigo-600">Keep the Quality.</span>
          </h1>
          <p className="text-lg text-slate-500 leading-relaxed">
            Intelligent compression to a specific target size (KB or MB). 
            Everything runs locally in your browser for maximum privacy.
          </p>
        </div>

        {/* Main Interface Grid */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          
          {/* Left Panel: Upload & Controls */}
          <div className="lg:col-span-5 space-y-6">
            
            {/* Upload Card */}
            <div 
              ref={dropZoneRef}
              onDrop={onDrop}
              onDragOver={onDragOver}
              className={`
                group relative bg-white rounded-3xl border-2 border-dashed 
                ${file ? 'border-indigo-200 bg-indigo-50/30' : 'border-slate-200 hover:border-indigo-400 hover:bg-slate-50'} 
                transition-all duration-300 ease-in-out h-64 flex flex-col items-center justify-center cursor-pointer overflow-hidden shadow-sm hover:shadow-md
              `}
              onClick={() => document.getElementById('fileInput')?.click()}
            >
              <input 
                id="fileInput" 
                type="file" 
                accept="image/*" 
                className="hidden" 
                onChange={(e) => handleFileChange(e.target.files ? e.target.files[0] : undefined)}
              />
              
              {file && previewOriginal ? (
                <div className="relative z-10 text-center p-6 w-full h-full flex flex-col items-center justify-center backdrop-blur-sm">
                  <img src={previewOriginal} alt="Preview" className="w-24 h-24 object-cover rounded-xl shadow-lg mb-4 rotate-3 group-hover:rotate-0 transition-transform duration-300" />
                  <p className="font-semibold text-slate-700 truncate max-w-[200px]">{file.name}</p>
                  <p className="text-sm text-slate-400 mt-1">{formatBytes(file.size)}</p>
                  <button 
                    onClick={(e) => { e.stopPropagation(); setFile(null); setCompressedImage(null); }}
                    className="absolute top-4 right-4 p-2 bg-white rounded-full shadow-sm hover:bg-red-50 text-slate-400 hover:text-red-500 transition-colors"
                  >
                    <X size={16} />
                  </button>
                </div>
              ) : (
                <div className="text-center p-6">
                  <div className="bg-indigo-100 w-16 h-16 rounded-2xl flex items-center justify-center mx-auto mb-4 group-hover:scale-110 transition-transform duration-300">
                    <Upload className="w-8 h-8 text-indigo-600" />
                  </div>
                  <p className="text-lg font-semibold text-slate-700 mb-1">Upload an Image</p>
                  <p className="text-sm text-slate-400">Drag & drop or click to browse</p>
                  <div className="mt-4 inline-block px-3 py-1 bg-slate-100 rounded-full text-xs font-medium text-slate-500">
                    JPG, PNG, WebP
                  </div>
                </div>
              )}
            </div>

            {/* Controls Card */}
            <div className={`bg-white rounded-3xl p-6 shadow-xl shadow-slate-200/50 border border-slate-100 transition-all duration-500 ${!file ? 'opacity-50 pointer-events-none grayscale' : 'opacity-100'}`}>
              <div className="flex items-center gap-3 mb-6">
                <div className="p-2 bg-slate-100 rounded-lg">
                  <RefreshCw className="w-5 h-5 text-slate-600" />
                </div>
                <h3 className="font-bold text-slate-800">Target Settings</h3>
              </div>
              
              <div className="space-y-5">
                <div>
                  <label className="block text-sm font-semibold text-slate-600 mb-2">Max File Size</label>
                  <div className="flex gap-2">
                    <input 
                      type="number" 
                      value={targetSize}
                      onChange={(e) => setTargetSize(Math.max(1, parseInt(e.target.value) || 0))}
                      className="flex-1 px-4 py-3 bg-slate-50 border border-slate-200 rounded-xl focus:ring-2 focus:ring-indigo-500 focus:border-transparent outline-none transition-all font-mono text-lg"
                      placeholder="500"
                    />
                    <div className="flex bg-slate-100 p-1 rounded-xl border border-slate-200">
                      {(['KB', 'MB'] as Unit[]).map((unit) => (
                        <button
                          key={unit}
                          onClick={() => setTargetUnit(unit)}
                          className={`px-4 py-2 rounded-lg text-sm font-bold transition-all ${
                            targetUnit === unit 
                              ? 'bg-white text-indigo-600 shadow-sm' 
                              : 'text-slate-500 hover:text-slate-700'
                          }`}
                        >
                          {unit}
                        </button>
                      ))}
                    </div>
                  </div>
                  <p className="text-xs text-slate-400 mt-2">
                    Target: {targetSize} {targetUnit} ({formatBytes(targetUnit === 'MB' ? targetSize * 1024 * 1024 : targetSize * 1024)})
                  </p>
                </div>

                <button 
                  onClick={compressImage}
                  disabled={isCompressing || !file}
                  className="w-full py-4 bg-slate-900 hover:bg-indigo-600 text-white rounded-xl font-bold text-lg shadow-lg hover:shadow-indigo-500/30 transition-all duration-300 disabled:opacity-70 disabled:cursor-not-allowed flex items-center justify-center gap-2 group"
                >
                  {isCompressing ? (
                    <>
                      <RefreshCw className="w-5 h-5 animate-spin" />
                      Compressing...
                    </>
                  ) : (
                    <>
                      <Sparkles className="w-5 h-5 group-hover:scale-110 transition-transform" />
                      Compress Image
                    </>
                  )}
                </button>
                
                {error && (
                  <div className="p-3 bg-red-50 text-red-600 text-sm rounded-xl flex items-center gap-2">
                    <AlertCircle size={16} />
                    {error}
                  </div>
                )}
              </div>
            </div>
          </div>

          {/* Right Panel: Results */}
          <div className="lg:col-span-7">
            {compressedImage && compressionStats ? (
              <div className="bg-white rounded-3xl p-1 shadow-2xl shadow-slate-200/50 border border-slate-100 overflow-hidden animate-in fade-in slide-in-from-bottom-8 duration-500">
                
                {/* Image Comparison Header */}
                <div className="p-6 border-b border-slate-100 flex items-center justify-between bg-white rounded-t-3xl">
                  <div>
                    <h2 className="text-xl font-bold text-slate-800 flex items-center gap-2">
                      <CheckCircle2 className="text-green-500 w-6 h-6" />
                      Ready to Download
                    </h2>
                    <p className="text-slate-500 text-sm mt-1">Optimization successful</p>
                  </div>
                  <div className="text-right">
                     <span className="inline-block px-3 py-1 bg-green-100 text-green-700 font-bold rounded-full text-sm">
                       -{compressionStats.reduction}%
                     </span>
                  </div>
                </div>

                {/* Main Preview Area */}
                <div className="relative bg-slate-50 p-6 flex flex-col items-center">
                  <div className="relative w-full max-w-md mx-auto aspect-square md:aspect-[4/3] rounded-2xl overflow-hidden shadow-lg border-4 border-white group">
                    <img 
                      src={compressedImage} 
                      alt="Compressed Result" 
                      className="w-full h-full object-contain bg-[url('https://www.transparenttextures.com/patterns/cubes.png')] bg-repeat"
                    />
                    <div className="absolute inset-0 pointer-events-none border-2 border-black/5 rounded-2xl"></div>
                  </div>
                </div>

                {/* Stats Grid */}
                <div className="grid grid-cols-2 divide-x divide-slate-100 border-b border-slate-100">
                  <div className="p-6 text-center">
                    <p className="text-xs font-semibold text-slate-400 uppercase tracking-wider mb-1">Original Size</p>
                    <p className="text-xl font-bold text-slate-700">{formatBytes(compressionStats.originalSize)}</p>
                  </div>
                  <div className="p-6 text-center bg-indigo-50/30">
                    <p className="text-xs font-semibold text-indigo-400 uppercase tracking-wider mb-1">New Size</p>
                    <p className="text-2xl font-black text-indigo-600">{formatBytes(compressionStats.compressedSize)}</p>
                  </div>
                </div>

                {/* Action Footer */}
                <div className="p-6 bg-slate-50 rounded-b-3xl">
                  <div className="flex flex-col md:flex-row items-center justify-between gap-4">
                     <p className="text-sm text-slate-500">
                       Dimensions: <span className="font-mono text-slate-700">{compressionStats.newDimensions}</span>
                     </p>
                     <button 
                        onClick={handleDownload}
                        className="w-full md:w-auto px-8 py-3 bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl font-bold shadow-lg shadow-indigo-200 transition-all transform hover:-translate-y-0.5 flex items-center justify-center gap-2"
                      >
                        <Download className="w-5 h-5" />
                        Download File
                      </button>
                  </div>
                </div>
              </div>
            ) : (
              // Empty State for Results
              <div className="h-full min-h-[400px] flex flex-col items-center justify-center text-center p-8 rounded-3xl border-2 border-dashed border-slate-200 bg-slate-50/50">
                <div className="w-20 h-20 bg-white rounded-full flex items-center justify-center shadow-sm mb-6">
                  <ImageIcon className="w-10 h-10 text-slate-300" />
                </div>
                <h3 className="text-xl font-bold text-slate-700 mb-2">No Image Processed</h3>
                <p className="text-slate-400 max-w-xs mx-auto">
                  Upload an image and set your target size to see the magic happen here.
                </p>
              </div>
            )}
          </div>
        </div>

        {/* Features / Footer Section */}
        <div className="mt-20 grid grid-cols-1 md:grid-cols-3 gap-8 pb-12">
          {[
            { title: "Browser-Based", desc: "No server uploads. Your photos never leave your device." },
            { title: "Smart Scale", desc: "Automatically adjusts quality and dimensions to fit." },
            { title: "Instant Preview", desc: "Compare results immediately before downloading." }
          ].map((item, i) => (
            <div key={i} className="bg-white p-6 rounded-2xl shadow-sm border border-slate-100">
              <h4 className="font-bold text-slate-800 mb-2">{item.title}</h4>
              <p className="text-sm text-slate-500">{item.desc}</p>
            </div>
          ))}
        </div>
      </main>
    </div>
  );
}
