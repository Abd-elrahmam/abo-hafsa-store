import { useEffect, useState } from 'react';
import { motion } from 'framer-motion';
import PublicNav from '../components/PublicNav';
import TicketTag from '../components/TicketTag';
import api, { getFileUrl } from '../api/axios';
import { MessageCircle } from "lucide-react";

const FLOW = ['استلام', 'فحص', 'قيد الإصلاح', 'جاهز للاستلام'];

const SERVICES = [
  { title: 'بيع وشراء موبايلات', desc: 'أجهزة مستعملة وجديدة متفحوصة، وشراء جهازك القديم بسعر عادل.', icon: '📱' },
  { title: 'صيانة الموبايلات', desc: 'كل أنواع الأعطال - شاشات، بطاريات، مشاكل سوفت وير - مع متابعة حالة الجهاز أونلاين.', icon: '🔧' },
  { title: 'إكسسوارات', desc: 'جرابات، سماعات، شواحن، وكابلات لكل الموديلات.', icon: '🎧' },
  { title: 'فودافون كاش وانستا باي', desc: 'إيداع وسحب وتحويل بسرعة وأمان في أي وقت المحل مفتوح.', icon: '💳' },
];

const fadeUp = {
  hidden: { opacity: 0, y: 24 },
  show: { opacity: 1, y: 0 },
};

export default function Landing() {
  const [phones, setPhones] = useState([]);
  const [accessories, setAccessories] = useState([]);
  const [otherSections, setOtherSections] = useState([]);
  const [cashAccounts, setCashAccounts] = useState([]);
  const [settings, setSettings] = useState(null);
  const [ticketNumber, setTicketNumber] = useState('');
  const [ticketResult, setTicketResult] = useState(null);
  const [ticketError, setTicketError] = useState('');

  useEffect(() => {
    api.get('/products/public')
      .then((res) => {
        setPhones(res.data.filter((p) => p.type === 'phone').slice(0, 8));
        setAccessories(res.data.filter((p) => p.type === 'accessory').slice(0, 8));

        // Any other category the owner created in the inventory gets its own section.
        const groups = {};
        res.data
          .filter((p) => p.type !== 'phone' && p.type !== 'accessory')
          .forEach((p) => {
            if (!groups[p.type]) groups[p.type] = { type: p.type, label: 'منتجات أخرى', items: [] };
            if (p.categoryLabel) groups[p.type].label = p.categoryLabel;
            groups[p.type].items.push(p);
          });
        setOtherSections(
          Object.values(groups).map((g) => ({ ...g, items: g.items.slice(0, 8) }))
        );
      })
      .catch(() => {
        setPhones([]);
        setAccessories([]);
        setOtherSections([]);
      });
    api.get('/settings/public')
      .then((res) => setSettings(res.data))
      .catch(() => setSettings(null));
    // Cash lines the owner chose to show (name + number only)
    api.get('/cash-accounts/public')
      .then((res) => setCashAccounts(res.data))
      .catch(() => setCashAccounts([]));
  }, []);

  const trackTicket = async (e) => {
    e.preventDefault();
    setTicketError('');
    setTicketResult(null);
    try {
      const { data } = await api.get(`/maintenance/track/${ticketNumber.trim()}`);
      setTicketResult(data);
    } catch (err) {
      setTicketError(err.response?.data?.message || 'حصل خطأ، جرب تاني');
    }
  };

  const whatsapp = (settings?.whatsappNumber || '201000000000').replace(/[^0-9]/g, '');
  const storeName = settings?.storeName || 'أبو حفصة ستور';

  return (
    <div className="min-h-screen overflow-x-hidden">
      {/* ambient background glow */}
      <div className="pointer-events-none fixed inset-0 -z-10">
        <div className="absolute -top-40 -right-40 w-[500px] h-[500px] bg-teal/10 rounded-full blur-3xl" />
        <div className="absolute top-1/3 -left-40 w-[400px] h-[400px] bg-gold/10 rounded-full blur-3xl" />
      </div>

      <PublicNav />

      {/* Hero Section */}
      <section className="max-w-6xl mx-auto px-5 pt-10 pb-16 grid lg:grid-cols-2 gap-10 items-center">
        <motion.div
          initial="hidden"
          animate="show"
          variants={fadeUp}
          transition={{ duration: 0.6, ease: 'easeOut' }}
          className="max-w-2xl"
        >
          <TicketTag active>محل موبايلات متكامل</TicketTag>
          <h1 className="mt-6 font-display font-800 text-4xl sm:text-5xl leading-tight text-cream">
            {storeName}
            <span className="block text-teal mt-2 text-2xl sm:text-3xl font-500">
              بيع، شراء، وصيانة موبايلاتك - وخدمات الدفع الإلكتروني كمان
            </span>
          </h1>
          <p className="mt-6 text-muted leading-relaxed">
            {settings?.aboutText || 'من شراء موبايل مستعمل تثق فيه، لحد إصلاح عطل مستعجل، أو إيداع فلوس على فودافون كاش وانستا باي - كل ده في مكان واحد، وتقدر تتابع حالة صيانة جهازك أونلاين من غير ما تتصل.'}
          </p>

          <div className="mt-10 flex flex-wrap items-center gap-2">
            {FLOW.map((step, i) => (
              <motion.div
                key={step}
                initial={{ opacity: 0, scale: 0.9 }}
                animate={{ opacity: 1, scale: 1 }}
                transition={{ delay: 0.15 * i, duration: 0.4 }}
                className="flex items-center gap-2"
              >
                <TicketTag active={i === 0}>{step}</TicketTag>
                {i < FLOW.length - 1 && <span className="text-panel2">—›</span>}
              </motion.div>
            ))}
          </div>
        </motion.div>

        {/* Store Image - Wide Cover Style */}
        <motion.div
          initial={{ opacity: 0, scale: 0.95 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ duration: 0.6, ease: 'easeOut', delay: 0.2 }}
          className="relative w-full"
        >
          {/* استخدام Inline Style لضمان الارتفاع والعرض */}
          <div 
            style={{ 
              width: '100%', 
              height: '350px', 
              borderRadius: '1.5rem', 
              overflow: 'hidden', 
              position: 'relative',
              border: '1px solid #2A2A2A', // لون تقريبي للـ panel2
              boxShadow: '0 20px 25px -5px rgba(0, 0, 0, 0.3)'
            }}
          >
            {settings?.storeImage ? (
              <>
                <img 
                  src={getFileUrl(settings.storeImage)} 
                  alt={storeName} 
                  style={{ width: '100%', height: '100%', objectFit: 'cover' }} 
                />
                {/* Gradient Overlay */}
                <div style={{ position: 'absolute', inset: 0, background: 'linear-gradient(to top, rgba(0,0,0,0.8) 0%, transparent 50%)' }}></div>
              </>
            ) : (
              <div className="w-full h-full flex items-center justify-center text-muted text-sm bg-panel2/50">
                صورة المحل هتظهر هنا
              </div>
            )}
            
            {/* Owner Info Card */}
            {(settings?.ownerImage || settings?.ownerName) && (
              <div 
                style={{ 
                  position: 'absolute', 
                  bottom: '1rem', 
                  right: '1rem', 
                  left: '1rem', 
                  backgroundColor: 'rgba(0,0,0,0.6)', 
                  backdropFilter: 'blur(10px)', 
                  border: '1px solid rgba(255,255,255,0.1)', 
                  borderRadius: '1rem', 
                  padding: '0.75rem', 
                  display: 'flex', 
                  alignItems: 'center', 
                  gap: '0.75rem' 
                }}
              >
                <div style={{ width: '3rem', height: '3rem', borderRadius: '50%', overflow: 'hidden', border: '2px solid #D4AF37', flexShrink: 0 }}>
                  {settings?.ownerImage && (
                    <img src={getFileUrl(settings.ownerImage)} alt={settings.ownerName} style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
                  )}
                </div>
                <div>
                  <p style={{ fontSize: '10px', color: 'rgba(255,255,255,0.7)' }}>صاحب المحل</p>
                  <p style={{ fontSize: '14px', fontWeight: 'bold', color: '#fff' }}>{settings?.ownerName}</p>
                </div>
              </div>
            )}
          </div>
        </motion.div>
      </section>

      {/* Track maintenance ticket */}
      <section id="track" className="max-w-6xl mx-auto px-5 py-16 border-t border-panel2">
        <h2 className="font-display font-700 text-2xl text-cream mb-2">متابعة حالة الصيانة</h2>
        <p className="text-muted text-sm mb-6">اكتب رقم التذكرة اللي اديناهولك (مثلاً 1001)</p>
        <form onSubmit={trackTicket} className="flex flex-wrap gap-3 max-w-md">
          <input
            value={ticketNumber}
            onChange={(e) => setTicketNumber(e.target.value)}
            placeholder="1001"
            inputMode="numeric"
            className="flex-1 min-w-[180px] bg-panel border border-panel2 rounded-xl px-4 py-2.5 font-mono text-cream focus:border-teal outline-none"
          />
          <button type="submit" className="bg-teal text-deep font-display font-700 px-5 py-2.5 rounded-xl hover:bg-teal/90 transition-colors">
            استعلام
          </button>
        </form>
        {ticketError && <p className="text-sm text-red-400 mt-3">{ticketError}</p>}
        {ticketResult && <TicketResultCard ticket={ticketResult} whatsapp={whatsapp} />}
      </section>

      {/* Services */}
      <section id="services" className="max-w-6xl mx-auto px-5 py-16 border-t border-panel2">
        <h2 className="font-display font-700 text-2xl text-cream mb-8">إيه اللي بنقدمه</h2>
        <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {SERVICES.map((s, i) => (
            <motion.div
              key={s.title}
              initial={{ opacity: 0, y: 20 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, margin: '-50px' }}
              transition={{ delay: i * 0.08, duration: 0.4 }}
              whileHover={{ y: -4 }}
              className="bg-panel rounded-2xl p-6 border border-panel2 hover:border-teal/50 transition-colors"
            >
              <span className="text-2xl">{s.icon}</span>
              <h3 className="font-display font-700 text-lg text-cream mt-3 mb-2">{s.title}</h3>
              <p className="text-sm text-muted leading-relaxed">{s.desc}</p>
            </motion.div>
          ))}
        </div>
      </section>

      {/* Catalog preview - phones */}
      <section id="catalog" className="max-w-6xl mx-auto px-5 py-16 border-t border-panel2">
        <div className="flex items-center justify-between mb-6">
          <h2 className="font-display font-700 text-2xl text-cream">الموبايلات المتاحة دلوقتي</h2>
          <TicketTag>{phones.length} جهاز متاح</TicketTag>
        </div>
        {phones.length === 0 ? (
          <p className="text-muted text-sm">مفيش أجهزة معروضة دلوقتي - كلم المحل مباشرة لمعرفة المتاح.</p>
        ) : (
          <ProductGrid items={phones} />
        )}
      </section>

      {/* Catalog preview - accessories */}
      <section id="accessories" className="max-w-6xl mx-auto px-5 py-16 border-t border-panel2">
        <div className="flex items-center justify-between mb-6">
          <h2 className="font-display font-700 text-2xl text-cream">الإكسسوارات المتاحة</h2>
          <TicketTag>{accessories.length} قطعة متاحة</TicketTag>
        </div>
        {accessories.length === 0 ? (
          <p className="text-muted text-sm">مفيش إكسسوارات معروضة دلوقتي - كلم المحل مباشرة لمعرفة المتاح.</p>
        ) : (
          <ProductGrid items={accessories} />
        )}
      </section>

      {/* Extra categories created from the inventory page */}
      {otherSections.map((sec) => (
        <section key={sec.type} id={`cat-${sec.type}`} className="max-w-6xl mx-auto px-5 py-16 border-t border-panel2">
          <div className="flex items-center justify-between mb-6">
            <h2 className="font-display font-700 text-2xl text-cream">{sec.label}</h2>
            <TicketTag>{sec.items.length} قطعة متاحة</TicketTag>
          </div>
          <ProductGrid items={sec.items} />
        </section>
      ))}

      {/* Cash accounts: only lines the owner turned on, and only if there are any */}
      {cashAccounts.length > 0 && <CashAccountsSection accounts={cashAccounts} whatsapp={whatsapp} />}

      {/* Contact */}
      <section id="contact" className="max-w-6xl mx-auto px-5 py-16 border-t border-panel2">
        <h2 className="font-display font-700 text-2xl text-cream mb-6">تواصل معانا</h2>
        <div className="flex flex-wrap gap-4">
          <motion.a
            whileHover={{ scale: 1.03 }}
            whileTap={{ scale: 0.98 }}
            href={`https://wa.me/${whatsapp}`}
            target="_blank"
            rel="noreferrer"
            className="bg-teal text-deep font-display font-700 px-6 py-3 rounded-xl"
          >
            كلمنا على واتساب
          </motion.a>
        </div>
      </section>

      {/* Footer: one horizontal row on wide screens, stacks on mobile */}
      <footer className="border-t border-panel2 py-6">
        <div className="max-w-6xl mx-auto px-5 flex flex-col sm:flex-row items-center justify-between gap-4">
          <p className="text-xs text-muted">© {new Date().getFullYear()} {storeName}</p>

          <div className="flex flex-wrap items-center justify-center gap-x-3 gap-y-1">
            <span className="text-sm text-muted">تصميم وتطوير</span>
            <span className="text-xl text-primary" style={{ fontFamily: "'Aref Ruqaa', serif" }}>
              عبدالرحمن فضل
            </span>
            <a
              href="https://wa.me/201021330018"
              target="_blank"
              rel="noopener noreferrer"
              className="flex items-center gap-1.5 text-green-500 hover:text-green-600 transition"
            >
              <MessageCircle size={18} />
              <span className="text-sm">تواصل عبر واتساب</span>
            </a>
          </div>
        </div>
      </footer>
    </div>
  );
}

const CASH_SERVICE_LABELS = {
  vodafone_cash: 'فودافون كاش',
  instapay: 'انستا باي',
  other_wallet: 'محافظ تانية',
};
const CASH_SERVICE_ORDER = ['vodafone_cash', 'instapay', 'other_wallet'];

// Copies the number to the clipboard, with a fallback for browsers that block the clipboard API
function CopyButton({ text }) {
  const [copied, setCopied] = useState(false);

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(text);
    } catch {
      const area = document.createElement('textarea');
      area.value = text;
      document.body.appendChild(area);
      area.select();
      try {
        document.execCommand('copy');
      } catch {
        /* ignore */
      }
      document.body.removeChild(area);
    }
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  };

  return (
    <button
      onClick={copy}
      className={`shrink-0 text-sm font-display font-700 px-4 py-2 rounded-lg transition-colors ${
        copied ? 'bg-teal/15 text-teal border border-teal/40' : 'bg-teal text-deep hover:bg-teal/90'
      }`}
    >
      {copied ? '✓ اتنسخ' : 'نسخ الرقم'}
    </button>
  );
}

// Name + number of each cash line, grouped by service and numbered inside each group
function CashAccountsSection({ accounts, whatsapp }) {
  const groups = CASH_SERVICE_ORDER.map((service) => ({
    service,
    items: accounts.filter((a) => a.service === service),
  })).filter((g) => g.items.length > 0);

  return (
    <section id="cash" className="max-w-6xl mx-auto px-5 py-16 border-t border-panel2">
      <h2 className="font-display font-700 text-2xl text-cream mb-2">حسابات التحويل</h2>
      <p className="text-muted text-sm mb-8">حوّل على أي رقم من دول، وابعتلنا صورة التحويل على واتساب.</p>

      {groups.map((g) => (
        <div key={g.service} className="mb-8">
          <h3 className="font-display font-700 text-lg text-cream mb-3">{CASH_SERVICE_LABELS[g.service]}</h3>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {g.items.map((a, i) => (
              <motion.div
                key={a._id}
                initial={{ opacity: 0, y: 20 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true, margin: '-50px' }}
                transition={{ delay: i * 0.06, duration: 0.4 }}
                className="bg-panel rounded-2xl p-5 border border-panel2"
              >
                <div className="flex items-center gap-3">
                  <span
                    className="flex items-center justify-center rounded-full font-bold text-sm bg-teal/15 text-teal shrink-0"
                    style={{ width: '2rem', height: '2rem' }}
                  >
                    {i + 1}
                  </span>
                  <p className="font-display font-700 text-cream text-lg leading-snug">{a.label}</p>
                </div>
                <div className="mt-4 flex items-center justify-between gap-3">
                  <p className="font-mono text-gold text-xl" style={{ direction: 'ltr' }}>
                    {a.identifier}
                  </p>
                  <CopyButton text={a.identifier} />
                </div>
              </motion.div>
            ))}
          </div>
        </div>
      ))}

      <a
        href={`https://wa.me/${whatsapp}?text=${encodeURIComponent('السلام عليكم، عملت تحويل وده إيصال التحويل')}`}
        target="_blank"
        rel="noreferrer"
        className="inline-flex items-center justify-center border border-teal/50 text-teal font-display font-700 px-6 py-3 rounded-xl hover:bg-teal/10 transition-colors"
      >
        ابعت صورة التحويل على واتساب
      </a>
    </section>
  );
}

// تعديل جذري في شكل كارت المنتج ليكون صغير وملموم
function ProductGrid({ items }) {
  return (
    <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
      {items.map((p, i) => (
        <motion.div
          key={p._id}
          initial={{ opacity: 0, y: 20 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, margin: '-50px' }}
          transition={{ delay: i * 0.05, duration: 0.4 }}
          whileHover={{ y: -3, transition: { duration: 0.2 } }}
          // تحسينات في التصميم
          className="bg-panel rounded-xl overflow-hidden border border-panel2 hover:border-teal/40 transition-colors flex flex-col group"
        >
          {/* صورة المنتج بحجم صغير ومربع */}
          <div className="relative overflow-hidden" style={{ width: '100%', aspectRatio: '1/1', backgroundColor: '#1F1F1F' }}>
            {p.imageUrl ? (
              <img 
                src={getFileUrl(p.imageUrl)} 
                alt={p.name} 
                style={{ width: '100%', height: '100%', objectFit: 'cover' }} 
                className="transition-transform duration-300 group-hover:scale-105"
              />
            ) : (
              <div style={{ width: '100%', height: '100%', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#888', fontSize: '12px' }}>
                مفيش صورة
              </div>
            )}
            {/* شارة الحالة */}
            <span style={{ position: 'absolute', top: '8px', right: '8px', backgroundColor: 'rgba(0,0,0,0.6)', padding: '2px 6px', borderRadius: '4px', fontSize: '9px', color: '#fff', backdropFilter: 'blur(4px)' }}>
              {p.condition === 'new' ? 'جديد' : 'مستعمل'}
            </span>
          </div>
          
          {/* تفاصيل المنتج */}
          <div style={{ padding: '10px', display: 'flex', flexDirection: 'column', flex: 1 }}>
            <h3 style={{ fontSize: '12px', fontWeight: 'bold', color: '#fff', marginBottom: '4px', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
              {p.name}
            </h3>
            {p.brand && <p style={{ fontSize: '10px', color: '#888', marginBottom: '8px' }}>{p.brand}</p>}
            
            <div style={{ marginTop: 'auto', display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
              <span style={{ fontSize: '13px', fontWeight: 'bold', color: '#D4AF37', fontFamily: 'monospace' }}>
                {p.sellingPrice} <span style={{ fontSize: '10px' }}>ج.م</span>
              </span>
            </div>
          </div>
        </motion.div>
      ))}
    </div>
  );
}

// The 4 stages a customer sees, in order. "delivered" counts as everything done.
const STEPS = [
  { key: 'received', label: 'استلام' },
  { key: 'diagnosing', label: 'فحص' },
  { key: 'in_repair', label: 'قيد الإصلاح' },
  { key: 'ready', label: 'جاهز للاستلام' },
];

const STATUS = {
  received: {
    label: 'تم الاستلام',
    icon: '📥',
    color: '#2563EB',
    hint: 'استلمنا جهازك وهنبدأ فحصه قريب.',
    step: 0,
  },
  diagnosing: {
    label: 'جاري الفحص',
    icon: '🔍',
    color: '#B45309',
    hint: 'بنفحص الجهاز ونحدد العطل بالظبط.',
    step: 1,
  },
  in_repair: {
    label: 'قيد الإصلاح',
    icon: '🔧',
    color: '#C2410C',
    hint: 'الفني شغال على جهازك دلوقتي.',
    step: 2,
  },
  ready: {
    label: 'جاهز للاستلام',
    icon: '✅',
    color: '#047857',
    hint: 'جهازك جاهز، تقدر تعدّي تستلمه في أي وقت المحل مفتوح.',
    step: 3,
  },
  delivered: {
    label: 'تم التسليم',
    icon: '🎉',
    color: '#475569',
    hint: 'الجهاز اتسلّم. شكرًا إنك اخترتنا.',
    step: 3,
  },
};

function TicketResultCard({ ticket, whatsapp }) {
  if (!ticket) return null;

  const status = STATUS[ticket.status] || {
    label: ticket.status,
    icon: 'ℹ️',
    color: '#475569',
    hint: '',
    step: 0,
  };
  const isDelivered = ticket.status === 'delivered';

  const waText = encodeURIComponent(`السلام عليكم، عايز أستفسر عن تذكرة الصيانة رقم ${ticket.ticketNumber}`);

  return (
    <motion.div
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      className="mt-8 bg-panel rounded-3xl border border-panel2 shadow-lg w-full max-w-2xl p-6 sm:p-8"
    >
      {/* Greeting + ticket number */}
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="text-sm text-muted mb-1">أهلاً بيك</p>
          <h3 className="font-display font-800 text-cream text-2xl sm:text-3xl">
            {ticket.customerName} 👋
          </h3>
        </div>
        <div className="text-left">
          <p className="text-xs text-muted mb-1">رقم التذكرة</p>
          <p className="font-mono text-gold text-2xl font-bold">#{ticket.ticketNumber}</p>
        </div>
      </div>

      {/* Status: the thing the customer came for, so it gets the biggest block */}
      <div
        className="mt-6 rounded-2xl p-5 flex items-center gap-4"
        style={{ backgroundColor: status.color, color: '#fff' }}
      >
        <span style={{ fontSize: '2.25rem', lineHeight: 1 }} aria-hidden="true">
          {status.icon}
        </span>
        <div>
          <p style={{ fontSize: '0.8rem', opacity: 0.85 }}>حالة جهازك</p>
          <p style={{ fontSize: '1.5rem', fontWeight: 800, lineHeight: 1.3 }}>{status.label}</p>
          {status.hint && <p style={{ fontSize: '0.9rem', opacity: 0.92, marginTop: '0.25rem' }}>{status.hint}</p>}
        </div>
      </div>

      {/* Progress stepper (dir=rtl so the first stage is on the right) */}
      <div dir="rtl" className="mt-7 flex">
        {STEPS.map((s, i) => {
          const done = isDelivered || i < status.step;
          const current = !isDelivered && i === status.step;
          const reached = done || current;
          return (
            <div key={s.key} className="relative flex-1 flex flex-col items-center text-center">
              {i > 0 && (
                <div
                  className="absolute"
                  style={{
                    top: '1.05rem',
                    left: '50%',
                    width: '100%',
                    height: '3px',
                    backgroundColor: reached ? status.color : 'rgba(128,128,128,0.3)',
                  }}
                />
              )}
              <div
                className="relative z-10 flex items-center justify-center rounded-full font-bold"
                style={{
                  width: '2.2rem',
                  height: '2.2rem',
                  fontSize: '0.95rem',
                  backgroundColor: reached ? status.color : '#fff',
                  color: reached ? '#fff' : '#9CA3AF',
                  border: `2px solid ${reached ? status.color : 'rgba(128,128,128,0.4)'}`,
                  boxShadow: current ? `0 0 0 5px ${status.color}33` : 'none',
                }}
              >
                {done ? '✓' : i + 1}
              </div>
              <p
                className={`mt-2 text-xs sm:text-sm ${reached ? 'text-cream font-bold' : 'text-muted'}`}
                style={{ maxWidth: '5.5rem' }}
              >
                {s.label}
              </p>
            </div>
          );
        })}
      </div>

      {/* Details */}
      <div className="mt-7 divide-y divide-panel2 text-base">
        <div className="flex justify-between gap-4 py-3">
          <span className="text-muted">الجهاز</span>
          <span className="text-cream font-bold text-left">{ticket.deviceModel}</span>
        </div>
        <div className="flex justify-between gap-4 py-3">
          <span className="text-muted">نوع العطل</span>
          <span className="text-cream font-bold text-left">{ticket.issueDescription}</span>
        </div>
        {ticket.estimatedCost > 0 && (
          <div className="flex justify-between gap-4 py-3">
            <span className="text-muted">التكلفة التقريبية</span>
            <span className="font-mono text-gold text-xl font-bold">{ticket.estimatedCost} جنيه</span>
          </div>
        )}
      </div>

      {whatsapp && (
        <a
          href={`https://wa.me/${whatsapp}?text=${waText}`}
          target="_blank"
          rel="noreferrer"
          className="mt-6 inline-flex items-center justify-center w-full sm:w-auto bg-teal text-deep font-display font-700 px-6 py-3 rounded-xl hover:bg-teal/90 transition-colors"
        >
          عندك استفسار؟ كلمنا على واتساب
        </a>
      )}
    </motion.div>
  );
}