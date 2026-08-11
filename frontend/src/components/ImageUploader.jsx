import { useRef, useState } from 'react';
import api, { getFileUrl } from '../api/axios';

export default function ImageUploader({ value, onChange, label, shape = 'square' }) {
  const inputRef = useRef(null);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState('');

  const handleFile = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setError('');
    setUploading(true);
    try {
      const formData = new FormData();
      formData.append('image', file);
      const { data } = await api.post('/upload', formData, {
        headers: { 'Content-Type': 'multipart/form-data' },
      });
      onChange(data.url);
    } catch (err) {
      setError(err.response?.data?.message || 'حصل خطأ في رفع الصورة');
    } finally {
      setUploading(false);
    }
  };

  const shapeClass = shape === 'circle' ? 'rounded-full' : 'rounded-2xl';

  const removeImage = (e) => {
    e.stopPropagation();
    onChange('');
  };

  return (
    <div>
      {label && <p className="text-sm text-muted mb-2">{label}</p>}
      <div
        onClick={() => inputRef.current?.click()}
        className={`relative w-32 h-32 ${shapeClass} bg-panel2 border-2 border-dashed border-panel2 overflow-hidden cursor-pointer group hover:border-teal transition-colors flex items-center justify-center`}
      >
        {value ? (
          <img src={getFileUrl(value)} alt={label || 'صورة'} className="w-full h-full object-cover" />
        ) : (
          <span className="text-muted text-xs text-center px-2">اضغط لرفع صورة</span>
        )}
        <div className="absolute inset-0 bg-deep/60 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center">
          <span className="text-cream text-xs">{uploading ? 'بيترفع...' : 'غيّر الصورة'}</span>
        </div>
        {value && (
          <button
            type="button"
            onClick={removeImage}
            title="مسح الصورة"
            className="absolute top-1.5 left-1.5 w-6 h-6 rounded-full bg-deep/80 text-red-400 flex items-center justify-center text-sm hover:bg-red-400 hover:text-deep transition-colors z-10"
          >
            ×
          </button>
        )}
      </div>
      <input
        ref={inputRef}
        type="file"
        accept="image/png, image/jpeg, image/webp, image/gif"
        onChange={handleFile}
        className="hidden"
      />
      {error && <p className="text-xs text-red-400 mt-1">{error}</p>}
    </div>
  );
}
