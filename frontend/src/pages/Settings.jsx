import { useState, useEffect } from 'react';
import api from '../api/axios';
import ImageUploader from '../components/ImageUploader';

export default function Settings() {
  const [form, setForm] = useState(null);
  const [saved, setSaved] = useState(false);
  const [activeTab, setActiveTab] = useState('profile'); // بروفايل أو أمان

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

  if (!form) return <div className="text-center py-20 text-muted">بيتحمّل...</div>;

  const handleChange = (e) => setForm({ ...form, [e.target.name]: e.target.value });

  const save = async (e) => {
    e.preventDefault();
    const { data } = await api.put('/settings', form);
    setForm(data);
    setSaved(true);
    setTimeout(() => setSaved(false), 3000);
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
    <div className="max-w-4xl mx-auto space-y-8 pb-12">
      {/* التابات */}
      <div className="flex items-center gap-6 border-b border-panel2 pb-2">
        <button
          onClick={() => setActiveTab('profile')}
          className={`font-display font-700 text-lg pb-2 transition-colors relative ${
            activeTab === 'profile' ? 'text-gold' : 'text-muted hover:text-cream'
          }`}
        >
          الملف الشخصي
          {activeTab === 'profile' && <span className="absolute bottom-0 left-0 w-full h-0.5 bg-gold rounded-t-md"></span>}
        </button>
        <button
          onClick={() => setActiveTab('security')}
          className={`font-display font-700 text-lg pb-2 transition-colors relative ${
            activeTab === 'security' ? 'text-gold' : 'text-muted hover:text-cream'
          }`}
        >
          الأمان والباسورد
          {activeTab === 'security' && <span className="absolute bottom-0 left-0 w-full h-0.5 bg-gold rounded-t-md"></span>}
        </button>
      </div>

      {/* محتوى تاب الملف الشخصي */}
      {activeTab === 'profile' && (
        <div className="animate-fadeIn">
          <form onSubmit={save} className="space-y-6">
            
            {/* كارت الصور */}
            <div className="bg-panel border border-panel2 rounded-2xl p-6">
              <h3 className="text-cream font-display font-700 mb-4 text-lg">صور المحل</h3>
              <div className="flex flex-wrap gap-8 items-center">
                <div className="p-1 bg-panel2 rounded-2xl">
                  <ImageUploader
                    label="غلاف المحل"
                    value={form.storeImage}
                    onChange={(url) => setForm({ ...form, storeImage: url })}
                  />
                </div>
                <div className="p-1 bg-panel2 rounded-full">
                  <ImageUploader
                    label="صورة الشخص"
                    value={form.ownerImage}
                    onChange={(url) => setForm({ ...form, ownerImage: url })}
                    shape="circle"
                  />
                </div>
              </div>
            </div>

            {/* كارت البيانات الأساسية */}
            <div className="bg-panel border border-panel2 rounded-2xl p-6 space-y-5">
              <h3 className="text-cream font-display font-700 mb-2 text-lg">البيانات الأساسية</h3>
              
              <div className="grid sm:grid-cols-2 gap-5">
                <div>
                  <label className="block text-xs font-700 text-muted mb-2 uppercase tracking-wide">اسم المحل</label>
                  <input name="storeName" value={form.storeName} onChange={handleChange} className="input w-full" />
                </div>
                <div>
                  <label className="block text-xs font-700 text-muted mb-2 uppercase tracking-wide">اسم صاحب المحل</label>
                  <input name="ownerName" value={form.ownerName} onChange={handleChange} className="input w-full" />
                </div>
              </div>

              <div>
                <label className="block text-xs font-700 text-muted mb-2 uppercase tracking-wide">رقم واتساب المحل</label>
                <input name="whatsappNumber" value={form.whatsappNumber} onChange={handleChange} className="input w-full dir-ltr text-right" placeholder="201012345678" />
                <p className="text-xs text-muted mt-1.5 leading-relaxed">
                  اكتب الرقم بكود الدولة (مثلاً 201012345678) من غير صفر أو علامة +.
                </p>
              </div>

              <div>
                <label className="block text-xs font-700 text-muted mb-2 uppercase tracking-wide">نبذة عن المحل</label>
                <textarea name="aboutText" value={form.aboutText} onChange={handleChange} className="input w-full resize-none" rows={4} placeholder="اكتب وصف قصير للمحل يظهر للزوار..." />
              </div>
            </div>

            {/* زرار الحفظ */}
            <div className="flex items-center gap-4">
              <button type="submit" className="bg-gold text-deep font-display font-700 px-8 py-3 rounded-xl hover:bg-gold/90 transition-colors shadow-lg shadow-gold/10">
                حفظ التغييرات
              </button>
              {saved && <span className="text-teal text-sm font-600 animate-fadeIn">تم حفظ البيانات بنجاح ✓</span>}
            </div>
          </form>
        </div>
      )}

      {/* محتوى تاب الأمان */}
      {activeTab === 'security' && (
        <div className="animate-fadeIn max-w-lg">
          <form onSubmit={submitPasswordChange} className="bg-panel border border-panel2 rounded-2xl p-6 space-y-5">
            <h3 className="text-cream font-display font-700 text-lg border-b border-panel2 pb-3 mb-2">تحديث كلمة المرور</h3>
            
            <div>
              <label className="block text-xs font-700 text-muted mb-2 uppercase tracking-wide">كلمة المرور الحالية</label>
              <input
                type="password"
                name="currentPassword"
                value={passwordForm.currentPassword}
                onChange={handlePasswordChange}
                className="input w-full dir-ltr text-right"
                required
              />
            </div>
            <div>
              <label className="block text-xs font-700 text-muted mb-2 uppercase tracking-wide">كلمة المرور الجديدة</label>
              <input
                type="password"
                name="newPassword"
                value={passwordForm.newPassword}
                onChange={handlePasswordChange}
                className="input w-full dir-ltr text-right"
                minLength={6}
                required
              />
            </div>
            <div>
              <label className="block text-xs font-700 text-muted mb-2 uppercase tracking-wide">تأكيد كلمة المرور الجديدة</label>
              <input
                type="password"
                name="confirmPassword"
                value={passwordForm.confirmPassword}
                onChange={handlePasswordChange}
                className="input w-full dir-ltr text-right"
                minLength={6}
                required
              />
            </div>

            {passwordError && <div className="p-3 bg-red-400/10 border border-red-400/20 rounded-lg text-sm text-red-400">{passwordError}</div>}
            {passwordMessage && <div className="p-3 bg-teal/10 border border-teal/20 rounded-lg text-sm text-teal">{passwordMessage}</div>}

            <div className="pt-2">
              <button type="submit" className="bg-teal text-deep font-display font-700 px-6 py-2.5 rounded-xl hover:bg-teal/90 transition-colors">
                تحديث كلمة المرور
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}