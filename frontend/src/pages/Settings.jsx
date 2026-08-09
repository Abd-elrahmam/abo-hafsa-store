import { useState, useEffect } from 'react';
import api from '../api/axios';
import ImageUploader from '../components/ImageUploader';

export default function Settings() {
  const [form, setForm] = useState(null);
  const [saved, setSaved] = useState(false);

  const [passwordForm, setPasswordForm] = useState({
    currentPassword: '',
    newPassword: '',
    confirmPassword: '',
  });
  const [passwordMessage, setPasswordMessage] = useState('');
  const [passwordError, setPasswordError] = useState('');

  useEffect(() => {
    api.get('/settings').then((res) => setForm(res.data));
  }, []);

  if (!form) return <p className="text-muted">بيتحمّل...</p>;

  const handleChange = (e) => setForm({ ...form, [e.target.name]: e.target.value });

  const save = async (e) => {
    e.preventDefault();
    const { data } = await api.put('/settings', form);
    setForm(data);
    setSaved(true);
    setTimeout(() => setSaved(false), 2000);
  };

  const handlePasswordChange = (e) =>
    setPasswordForm({ ...passwordForm, [e.target.name]: e.target.value });

  const submitPasswordChange = async (e) => {
    e.preventDefault();
    setPasswordError('');
    setPasswordMessage('');

    if (passwordForm.newPassword !== passwordForm.confirmPassword) {
      setPasswordError('الباسورد الجديد وتأكيده مش متطابقين');
      return;
    }

    try {
      await api.put('/auth/change-password', {
        currentPassword: passwordForm.currentPassword,
        newPassword: passwordForm.newPassword,
      });
      setPasswordMessage('اتغيّر الباسورد بنجاح ✓');
      setPasswordForm({ currentPassword: '', newPassword: '', confirmPassword: '' });
      setTimeout(() => setPasswordMessage(''), 3000);
    } catch (err) {
      setPasswordError(err.response?.data?.message || 'حصل خطأ، حاول تاني');
    }
  };

  return (
    <div className="space-y-8">
      <div>
        <h1 className="font-display font-800 text-2xl text-cream mb-6">إعدادات المحل</h1>

        <form onSubmit={save} className="bg-panel border border-panel2 rounded-2xl p-6 space-y-6 max-w-2xl">
          <div className="flex flex-wrap gap-8">
            <ImageUploader
              label="صورة المحل"
              value={form.storeImage}
              onChange={(url) => setForm({ ...form, storeImage: url })}
            />
            <ImageUploader
              label="صورة صاحب المحل"
              value={form.ownerImage}
              onChange={(url) => setForm({ ...form, ownerImage: url })}
              shape="circle"
            />
          </div>

          <div>
            <label className="block text-sm text-muted mb-1">اسم المحل</label>
            <input name="storeName" value={form.storeName} onChange={handleChange} className="input" />
          </div>

          <div>
            <label className="block text-sm text-muted mb-1">اسم صاحب المحل</label>
            <input name="ownerName" value={form.ownerName} onChange={handleChange} className="input" />
          </div>

          <div>
            <label className="block text-sm text-muted mb-1">رقم واتساب المحل</label>
            <input name="whatsappNumber" value={form.whatsappNumber} onChange={handleChange} className="input" placeholder="201012345678" />
            <p className="text-xs text-muted mt-1">
              اكتب الرقم بكود الدولة من غير صفر ومن غير + أو مسافات. مثال: لو رقم المحل 01012345678، اكتبه 201012345678
            </p>
          </div>

          <div>
            <label className="block text-sm text-muted mb-1">نبذة عن المحل (تظهر في الصفحة الرئيسية)</label>
            <textarea name="aboutText" value={form.aboutText} onChange={handleChange} className="input" rows={3} />
          </div>

          <button type="submit" className="bg-gold text-deep font-display font-700 px-6 py-2.5 rounded-xl">
            حفظ الإعدادات
          </button>
          {saved && <span className="text-teal text-sm mr-3">تم الحفظ ✓</span>}
        </form>
      </div>

      <div>
        <h2 className="font-display font-800 text-xl text-cream mb-4">تغيير باسورد الدخول</h2>
        <form onSubmit={submitPasswordChange} className="bg-panel border border-panel2 rounded-2xl p-6 space-y-4 max-w-md">
          <div>
            <label className="block text-sm text-muted mb-1">الباسورد الحالي</label>
            <input
              type="password"
              name="currentPassword"
              value={passwordForm.currentPassword}
              onChange={handlePasswordChange}
              className="input"
              required
            />
          </div>
          <div>
            <label className="block text-sm text-muted mb-1">الباسورد الجديد</label>
            <input
              type="password"
              name="newPassword"
              value={passwordForm.newPassword}
              onChange={handlePasswordChange}
              className="input"
              minLength={6}
              required
            />
          </div>
          <div>
            <label className="block text-sm text-muted mb-1">تأكيد الباسورد الجديد</label>
            <input
              type="password"
              name="confirmPassword"
              value={passwordForm.confirmPassword}
              onChange={handlePasswordChange}
              className="input"
              minLength={6}
              required
            />
          </div>

          {passwordError && <p className="text-sm text-red-400">{passwordError}</p>}
          {passwordMessage && <p className="text-sm text-teal">{passwordMessage}</p>}

          <button type="submit" className="bg-teal text-deep font-display font-700 px-6 py-2.5 rounded-xl">
            تغيير الباسورد
          </button>
        </form>
        
      </div>
      
    </div>
  );
}
