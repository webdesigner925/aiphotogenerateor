import React, { useState, useRef } from 'react';
import { 
  Upload, 
  WandSparkles, 
  Loader2, 
  Download, 
  Smartphone, 
  Monitor, 
  Square,
  Camera,
  AlertCircle,
  X,
  LayoutGrid, // For Feed icon
  Heart, // For Library icon
  Save, // For Save to Library icon
  PlusSquare // For Create icon
} from 'lucide-react';

// --- Utility Functions (No changes) ---

const toBase64 = (file) => new Promise((resolve, reject) => {
  const reader = new FileReader();
  reader.readAsDataURL(file);
  reader.onload = () => resolve(reader.result.split(',')[1]);
  reader.onerror = (error) => reject(error);
});

const fetchWithBackoff = async (url, options, retries = 3) => {
  let delay = 1000;
  for (let i = 0; i < retries; i++) {
    try {
      const response = await fetch(url, options);
      if (response.ok) return response;
      if (response.status === 429 || response.status >= 500) {
        await new Promise(resolve => setTimeout(resolve, delay));
        delay *= 2;
      } else {
        return response;
      }
    } catch (error) {
      await new Promise(resolve => setTimeout(resolve, delay));
      delay *= 2;
    }
  }
  throw new Error('API call failed after multiple retries.');
};

// --- Reusable UI Components ---

function RatioButton({ label, icon, onClick, isActive }) {
  return (
    <button
      onClick={onClick}
      className={`flex-1 flex flex-col items-center justify-center p-3 rounded-lg text-xs space-y-1 transition-all ${
        isActive 
          ? 'bg-cyan-600 text-white shadow-md' 
          : 'bg-gray-700 text-gray-300 hover:bg-gray-600'
      }`}
    >
      {icon}
      <span>{label}</span>
    </button>
  );
}

// --- Page Components ---

/**
 * CreatePage
 * This component contains the entire UI for generating images.
 * It manages its own state for the generator.
 * @param {object} props - Receives setLibraryImages function from App.
 */
function CreatePage({ setLibraryImages }) {
  const [uploadedImage, setUploadedImage] = useState(null); // URL for display
  const [originalFile, setOriginalFile] = useState(null); // File for API
  const [generatedImage, setGeneratedImage] = useState(null); // Base64 from API
  const [prompt, setPrompt] = useState("");
  const [aspectRatio, setAspectRatio] = useState("1/1");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [showSaveSuccess, setShowSaveSuccess] = useState(false);

  const fileInputRef = useRef(null);

  const handleImageUpload = (e) => {
    const file = e.target.files[0];
    if (file && file.type.startsWith("image/")) {
      setOriginalFile(file);
      setUploadedImage(URL.createObjectURL(file));
      setGeneratedImage(null);
      setError(null);
    } else {
      setError("Only image files can be uploaded.");
    }
  };

  const triggerUpload = () => fileInputRef.current.click();

  const clearUploadedImage = () => {
    setUploadedImage(null);
    setOriginalFile(null);
    if (fileInputRef.current) fileInputRef.current.value = "";
  };

  const handleGenerate = async () => {
    if (!prompt) {
      setError("A prompt is required to generate an image.");
      return;
    }
    setLoading(true);
    setError(null);
    setGeneratedImage(null);
    setShowSaveSuccess(false);

    const apiKey = "";
    const apiUrl = `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash-image-preview:generateContent?key=${apiKey}`;

    try {
      let parts = [{ text: prompt }];
      if (originalFile) {
        const base64Data = await toBase64(originalFile);
        parts.push({
          inlineData: { mimeType: originalFile.type, data: base64Data }
        });
      }
      const payload = {
        contents: [{ parts }],
        generationConfig: { responseModalities: ['TEXT', 'IMAGE'] },
      };
      const response = await fetchWithBackoff(apiUrl, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      });
      if (!response.ok) {
        const errorData = await response.json();
        throw new Error(errorData.error?.message || `HTTP error! status: ${response.status}`);
      }
      const result = await response.json();
      const base64Data = result?.candidates?.[0]?.content?.parts?.find(p => p.inlineData)?.inlineData?.data;
      if (base64Data) {
        setGeneratedImage(base64Data);
        clearUploadedImage();
      } else {
        setError("No image found in API response. Try a different prompt.");
      }
    } catch (err) {
      console.error("Image generation error:", err);
      setError(`Error: ${err.message}. Please try again.`);
    } finally {
      setLoading(false);
    }
  };

  const handleDownload = () => {
    if (!generatedImage) return;
    const link = document.createElement('a');
    link.href = `data:image/png;base64,${generatedImage}`;
    link.download = 'generated-by-nano-banana.png';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const handleSaveToLibrary = () => {
    if (!generatedImage) return;
    // Call the function passed from App component to update the library
    setLibraryImages(prevImages => [generatedImage, ...prevImages]);
    setShowSaveSuccess(true);
    setTimeout(() => setShowSaveSuccess(false), 2000); // Hide message after 2s
  };

  const ratioClasses = { '1/1': 'aspect-square', '4/5': 'aspect-[4/5]', '16/9': 'aspect-video' };
  const ratioClass = ratioClasses[aspectRatio] || 'aspect-square';
  const displayImage = generatedImage ? `data:image/png;base64,${generatedImage}` : uploadedImage;

  return (
    <div className="flex flex-col md:flex-row h-full bg-gray-900 text-white">
      {/* --- Sidebar (Controls) --- */}
      <aside className="w-full md:w-80 lg:w-96 bg-gray-800 p-5 md:p-6 overflow-y-auto shadow-lg space-y-6">
        <h1 className="text-2xl font-bold text-center text-cyan-400">
          Create
        </h1>
        
        <div className="space-y-3">
          <h2 className="text-lg font-semibold text-gray-200 border-b border-gray-700 pb-2">Reference Image (Optional)</h2>
          <input type="file" ref={fileInputRef} onChange={handleImageUpload} accept="image/*" className="hidden" />
          <button onClick={triggerUpload} className="w-full flex items-center justify-center gap-2 p-3 bg-cyan-600 text-white rounded-lg font-medium hover:bg-cyan-700 transition-all">
            <Upload size={20} />
            <span>Upload Reference Image</span>
          </button>
          {uploadedImage && (
             <button onClick={clearUploadedImage} className="w-full flex items-center justify-center gap-2 p-2 bg-gray-600 text-gray-200 rounded-lg text-sm font-medium hover:bg-gray-500 transition-all">
              <X size={16} />
              <span>Clear Image</span>
            </button>
          )}
        </div>

        <div className="space-y-3">
          <h2 className="text-lg font-semibold text-gray-200 border-b border-gray-700 pb-2">AI Generation</h2>
          <textarea
            value={prompt}
            onChange={(e) => setPrompt(e.target.value)}
            placeholder="Describe the image you want to create..."
            rows={3}
            className="w-full p-2 bg-gray-700 border border-gray-600 rounded-lg text-sm placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-cyan-500"
          />
          <button onClick={handleGenerate} disabled={loading} className="w-full flex items-center justify-center gap-2 p-3 bg-gradient-to-r from-purple-500 to-pink-500 text-white rounded-lg font-bold hover:opacity-90 transition-all disabled:opacity-50 disabled:cursor-not-allowed">
            {loading ? <Loader2 size={20} className="animate-spin" /> : <WandSparkles size={20} />}
            <span>{loading ? 'Generating...' : (originalFile ? 'Generate from Image' : 'Generate')}</span>
          </button>
          {error && (
            <div className="flex items-center gap-2 text-red-400 text-sm p-2 bg-red-900/50 rounded-lg">
              <AlertCircle size={16} />
              <span>{error}</span>
            </div>
          )}
        </div>
        
        <div className="space-y-3">
          <h2 className="text-lg font-semibold text-gray-200 border-b border-gray-700 pb-2">Aspect Ratio</h2>
          <div className="flex gap-3">
            <RatioButton label="Square" icon={<Square size={18} />} onClick={() => setAspectRatio('1/1')} isActive={aspectRatio === '1/1'} />
            <RatioButton label="Portrait" icon={<Smartphone size={18} />} onClick={() => setAspectRatio('4/5')} isActive={aspectRatio === '4/5'} />
            <RatioButton label="Landscape" icon={<Monitor size={18} />} onClick={() => setAspectRatio('16/9')} isActive={aspectRatio === '16/9'} />
          </div>
        </div>
      </aside>

      {/* --- Main Content (Image Display) --- */}
      <main className="flex-1 flex flex-col items-center justify-center p-4 md:p-8 bg-gray-900 overflow-hidden">
        <div className={`w-full max-w-4xl bg-gray-900 rounded-lg shadow-xl overflow-hidden transition-all duration-300 ${ratioClass}`}>
          {displayImage ? (
            <img src={displayImage} alt="Preview" className="w-full h-full object-contain" />
          ) : (
            <div className={`w-full h-full flex flex-col items-center justify-center text-gray-500 bg-gray-800/50 rounded-lg ${ratioClass}`}>
              <Camera size={64} />
              <p className="mt-4 text-lg">Upload a reference image</p>
              <p className="text-sm text-gray-400">...or write a prompt to generate</p>
            </div>
          )}
        </div>
        
        {/* --- Action Buttons (Save/Download) --- */}
        <div className="mt-6 flex gap-4">
          {generatedImage && (
            <>
              <button onClick={handleDownload} className="flex items-center justify-center gap-2 p-3 px-6 bg-green-600 text-white rounded-lg font-bold hover:bg-green-700 transition-all shadow-lg">
                <Download size={20} />
                <span>Save Image</span>
              </button>
              <button onClick={handleSaveToLibrary} className="flex items-center justify-center gap-2 p-3 px-6 bg-cyan-600 text-white rounded-lg font-bold hover:bg-cyan-700 transition-all shadow-lg">
                <Save size={20} />
                <span>Save to Library</span>
              </button>
            </>
          )}
        </div>
        {showSaveSuccess && (
          <div className="mt-4 text-green-400 text-sm">Saved to Library!</div>
        )}
      </main>
    </div>
  );
}

/**
 * FeedPage
 * This component shows a feed of images.
 * Currently uses placeholder images.
 */
function FeedPage() {
  // Dummy data for the feed
  const feedImages = [
    { id: 1, src: "https://placehold.co/600x600/9333ea/white?text=AI+Art+1", alt: "AI Art 1" },
    { id: 2, src: "https://placehold.co/600x800/db2777/white?text=AI+Art+2", alt: "AI Art 2" },
    { id: 3, src: "https://placehold.co/800x600/14b8a6/white?text=AI+Art+3", alt: "AI Art 3" },
    { id: 4, src: "https://placehold.co/600x600/f59e0b/white?text=AI+Art+4", alt: "AI Art 4" },
    { id: 5, src: "https://placehold.co/600x800/ef4444/white?text=AI+Art+5", alt: "AI Art 5" },
    { id: 6, src: "https://placehold.co/800x600/3b82f6/white?text=AI+Art+6", alt: "AI Art 6" },
  ];

  return (
    <div className="p-4 md:p-8 bg-gray-900 text-white min-h-full">
      <h1 className="text-3xl font-bold text-center text-cyan-400 mb-8">Feed</h1>
      <div className="grid grid-cols-2 md:grid-cols-3 gap-4">
        {feedImages.map(img => (
          <div key={img.id} className="rounded-lg overflow-hidden shadow-lg">
            <img src={img.src} alt={img.alt} className="w-full h-full object-cover aspect-[4/5]" />
          </div>
        ))}
      </div>
    </div>
  );
}

/**
 * LibraryPage
 * This component shows images saved by the user.
 * @param {object} props - Receives libraryImages array from App.
 */
function LibraryPage({ libraryImages }) {
  return (
    <div className="p-4 md:p-8 bg-gray-900 text-white min-h-full">
      <h1 className="text-3xl font-bold text-center text-cyan-400 mb-8">My Library</h1>
      {libraryImages.length === 0 ? (
        <div className="flex flex-col items-center justify-center text-gray-500 mt-20">
          <Heart size={64} />
          <p className="mt-4 text-lg">Your library is empty.</p>
          <p className="text-sm">Generated images will appear here after you save them.</p>
        </div>
      ) : (
        <div className="grid grid-cols-2 md:grid-cols-3 gap-4">
          {libraryImages.map((base64Data, index) => (
            <div key={index} className="rounded-lg overflow-hidden shadow-lg">
              <img 
                src={`data:image/png;base64,${base64Data}`} 
                alt={`Generated library item ${index + 1}`} 
                className="w-full h-full object-cover aspect-square" 
              />
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

/**
 * BottomMenuBar
 * This component renders the fixed navigation bar at the bottom.
 * @param {object} props - Receives currentPage and setCurrentPage.
 */
function BottomMenuBar({ currentPage, setCurrentPage }) {
  
  // This is the data for the menu items
  const menuItems = [
    { name: 'Feed', icon: <LayoutGrid size={24} />, page: 'feed' },
    { name: 'Create', icon: <PlusSquare size={24} />, page: 'create' },
    { name: 'Library', icon: <Heart size={24} />, page: 'library' },
  ];

  return (
    // This is the main container for the menu bar.
    // 'sticky bottom-0' makes it stick to the bottom.
    // 'w-full' makes it full-width.
    // 'bg-gray-800' gives it a dark background.
    // 'border-t border-gray-700' adds a subtle top border.
    <nav className="sticky bottom-0 w-full bg-gray-800 border-t border-gray-700 shadow-lg md:hidden">
      {/* This 'div' uses flexbox to arrange the items horizontally */}
      <div className="flex justify-around items-center h-16">
        
        {/* We loop over the menuItems array to create a button for each item */}
        {menuItems.map((item) => (
          
          // This is the button for a single menu item
          <button
            key={item.page}
            // 'onClick' changes the 'currentPage' state in the App component
            onClick={() => setCurrentPage(item.page)}
            // 'flex-1' makes each button take equal space
            // 'flex flex-col' arranges the icon and text vertically
            // 'items-center justify-center' centers the content
            // 'transition-all' makes color changes smooth
            className={`flex-1 flex flex-col items-center justify-center h-full transition-all ${
              // This logic changes the text color if the button is for the 'currentPage'
              currentPage === item.page 
                ? 'text-cyan-400'  // Active color
                : 'text-gray-400 hover:text-cyan-300' // Inactive color
            }`}
          >
            {/* This renders the icon (e.g., <LayoutGrid />) */}
            {item.icon}
            
            {/* This renders the text label (e.g., "Feed") */}
            <span className="text-xs font-medium mt-1">{item.name}</span>
          </button>
        ))}
      </div>
    </nav>
  );
}

/**
 * Main App Component
 * This is the root component that manages the pages and library.
 */
export default function App() {
  // 'currentPage' state tracks which page to show: 'create', 'feed', or 'library'
  const [currentPage, setCurrentPage] = useState('create');
  
  // 'libraryImages' state stores all images saved by the user
  const [libraryImages, setLibraryImages] = useState([]);

  // This function renders the correct page based on the 'currentPage' state
  const renderPage = () => {
    switch (currentPage) {
      case 'create':
        // We pass 'setLibraryImages' so the CreatePage can add images to our library
        return <CreatePage setLibraryImages={setLibraryImages} />;
      case 'feed':
        return <FeedPage />;
      case 'library':
        // We pass 'libraryImages' so the LibraryPage can display them
        return <LibraryPage libraryImages={libraryImages} />;
      default:
        return <CreatePage setLibraryImages={setLibraryImages} />;
    }
  };

  return (
    // This main container is set to full screen height
    // 'flex flex-col' arranges the page content and menu bar vertically
    <div className="flex flex-col h-screen bg-gray-900">
      
      {/* This is the main content area.
        'flex-1' makes it take all available space, pushing the menu bar to the bottom.
        'overflow-y-auto' allows the page content to scroll if it's too long.
      */}
      <main className="flex-1 overflow-y-auto">
        {renderPage()}
      </main>
      
      {/* This is the Bottom Menu Bar component.
        We pass 'currentPage' so it knows which button to highlight.
        We pass 'setCurrentPage' so the buttons can change the active page.
      */}
      <BottomMenuBar currentPage={currentPage} setCurrentPage={setCurrentPage} />
    </div>
  );
}

