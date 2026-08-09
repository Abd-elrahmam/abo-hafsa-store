import { useEffect, useState } from "react";
import { motion } from "framer-motion";
import PublicNav from "../components/PublicNav";
import TicketTag from "../components/TicketTag";
import api, { getFileUrl } from "../api/axios";
import { MessageCircle } from "lucide-react";

const FLOW = ["استلام", "فحص", "قيد الإصلاح", "جاهز للاستلام"];

const SERVICES = [
  {
    title: "بيع وشراء موبايلات",
    desc: "أجهزة مستعملة وجديدة متفحوصة، وشراء جهازك القديم بسعر عادل.",
    icon: "📱",
  },
  {
    title: "صيانة الموبايلات",
    desc: "كل أنواع الأعطال - شاشات، بطاريات، مشاكل سوفت وير - مع متابعة حالة الجهاز أونلاين.",
    icon: "🔧",
  },
  {
    title: "إكسسوارات",
    desc: "جرابات، سماعات، شواحن، وكابلات لكل الموديلات.",
    icon: "🎧",
  },
  {
    title: "فودافون كاش وانستا باي",
    desc: "إيداع وسحب وتحويل بسرعة وأمان في أي وقت المحل مفتوح.",
    icon: "💳",
  },
];

const fadeUp = {
  hidden: { opacity: 0, y: 24 },
  show: { opacity: 1, y: 0 },
};

export default function Landing() {
  const [products, setProducts] = useState([]);
  const [settings, setSettings] = useState(null);
  const [ticketNumber, setTicketNumber] = useState("");
  const [ticketResult, setTicketResult] = useState(null);
  const [ticketError, setTicketError] = useState("");

  useEffect(() => {
    api
      .get("/products/public")
      .then((res) => setProducts(res.data.slice(0, 6)))
      .catch(() => setProducts([]));
    api
      .get("/settings/public")
      .then((res) => setSettings(res.data))
      .catch(() => setSettings(null));
  }, []);

  const trackTicket = async (e) => {
    e.preventDefault();
    setTicketError("");
    setTicketResult(null);
    try {
      const { data } = await api.get(
        `/maintenance/track/${ticketNumber.trim()}`,
      );
      setTicketResult(data);
    } catch (err) {
      setTicketError(err.response?.data?.message || "حصل خطأ، جرب تاني");
    }
  };

  const whatsapp = (settings?.whatsappNumber || "201000000000").replace(
    /[^0-9]/g,
    "",
  );
  const storeName = settings?.storeName || "أبو حفصة ستور";

  return (
    <div className="min-h-screen overflow-x-hidden">
      {/* ambient background glow */}
      <div className="pointer-events-none fixed inset-0 -z-10">
        <div className="absolute -top-40 -right-40 w-[500px] h-[500px] bg-teal/10 rounded-full blur-3xl" />
        <div className="absolute top-1/3 -left-40 w-[400px] h-[400px] bg-gold/10 rounded-full blur-3xl" />
      </div>

      <PublicNav />

      {/* Hero */}
      <section className="max-w-6xl mx-auto px-5 pt-16 pb-20 grid lg:grid-cols-[1.2fr,1fr] gap-10 items-center">
        <motion.div
          initial="hidden"
          animate="show"
          variants={fadeUp}
          transition={{ duration: 0.6, ease: "easeOut" }}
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
            {settings?.aboutText ||
              "من شراء موبايل مستعمل تثق فيه، لحد إصلاح عطل مستعجل، أو إيداع فلوس على فودافون كاش وانستا باي - كل ده في مكان واحد، وتقدر تتابع حالة صيانة جهازك أونلاين من غير ما تتصل."}
          </p>

          {/* Signature element: the repair-ticket flow ticker */}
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

        {/* Store + owner photo */}
        <motion.div
          initial={{ opacity: 0, scale: 0.95 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ duration: 0.6, ease: "easeOut", delay: 0.2 }}
          className="relative"
        >
          <div className="aspect-[4/3] rounded-3xl overflow-hidden border border-panel2 bg-panel">
            {settings?.storeImage ? (
              <img
                src={getFileUrl(settings.storeImage)}
                alt={storeName}
                className="w-full h-full object-cover"
              />
            ) : (
              <div className="w-full h-full flex items-center justify-center text-muted text-sm">
                صورة المحل هتظهر هنا
              </div>
            )}
          </div>
          {(settings?.ownerImage || settings?.ownerName) && (
            <div className="absolute -bottom-6 -left-6 sm:-left-10 bg-panel border border-panel2 rounded-2xl p-3 pl-5 flex items-center gap-3 shadow-xl">
              <div className="w-14 h-14 rounded-full overflow-hidden border-2 border-gold flex-shrink-0 bg-panel2">
                {settings?.ownerImage && (
                  <img
                    src={getFileUrl(settings.ownerImage)}
                    alt={settings.ownerName}
                    className="w-full h-full object-cover"
                  />
                )}
              </div>
              <div>
                <p className="text-xs text-muted">صاحب المحل</p>
                <p className="font-display font-700 text-cream text-sm">
                  {settings?.ownerName}
                </p>
              </div>
            </div>
          )}
        </motion.div>
      </section>

      {/* Track maintenance ticket - right after the hero, since this is the #1 reason customers visit */}
      <section
        id="track"
        className="max-w-6xl mx-auto px-5 py-16 border-t border-panel2"
      >
        <h2 className="font-display font-700 text-2xl text-cream mb-2">
          متابعة حالة الصيانة
        </h2>
        <p className="text-muted text-sm mb-6">
          اكتب رقم التذكرة اللي اديناهولك (مثلاً 1001)
        </p>
        <form onSubmit={trackTicket} className="flex flex-wrap gap-3 max-w-md">
          <input
            value={ticketNumber}
            onChange={(e) => setTicketNumber(e.target.value)}
            placeholder="1001"
            inputMode="numeric"
            className="flex-1 min-w-[180px] bg-panel border border-panel2 rounded-xl px-4 py-2.5 font-mono text-cream focus:border-teal outline-none"
          />
          <button
            type="submit"
            className="bg-teal text-deep font-display font-700 px-5 py-2.5 rounded-xl hover:bg-teal/90 transition-colors"
          >
            استعلام
          </button>
        </form>
        {ticketError && (
          <p className="text-sm text-red-400 mt-3">{ticketError}</p>
        )}
        {ticketResult && (
          <motion.div
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            className="mt-6 bg-panel rounded-2xl p-6 border border-panel2 max-w-md"
          >
            <p className="font-display font-800 text-cream text-lg mb-1">
              أهلاً {ticketResult.customerName} 👋
            </p>
            <p className="font-mono text-gold text-sm mb-4">
              تذكرة رقم {ticketResult.ticketNumber}
            </p>

            <div className="space-y-2 text-sm">
              <div className="flex justify-between">
                <span className="text-muted">الجهاز</span>
                <span className="text-cream">{ticketResult.deviceModel}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-muted">نوع العطل</span>
                <span className="text-cream">
                  {ticketResult.issueDescription}
                </span>
              </div>
              {ticketResult.estimatedCost > 0 && (
                <div className="flex justify-between">
                  <span className="text-muted">التكلفة التقريبية</span>
                  <span className="font-mono text-gold">
                    {ticketResult.estimatedCost} جنيه
                  </span>
                </div>
              )}
            </div>

            <p className="text-muted text-sm mt-4">
              الحالة:{" "}
              <TicketTag active>{statusLabel(ticketResult.status)}</TicketTag>
            </p>
          </motion.div>
        )}
      </section>

      {/* Services */}
      <section
        id="services"
        className="max-w-6xl mx-auto px-5 py-16 border-t border-panel2"
      >
        <h2 className="font-display font-700 text-2xl text-cream mb-8">
          إيه اللي بنقدمه
        </h2>
        <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {SERVICES.map((s, i) => (
            <motion.div
              key={s.title}
              initial={{ opacity: 0, y: 20 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, margin: "-50px" }}
              transition={{ delay: i * 0.08, duration: 0.4 }}
              whileHover={{ y: -4 }}
              className="bg-panel rounded-2xl p-6 border border-panel2 hover:border-teal/50 transition-colors"
            >
              <span className="text-2xl">{s.icon}</span>
              <h3 className="font-display font-700 text-lg text-cream mt-3 mb-2">
                {s.title}
              </h3>
              <p className="text-sm text-muted leading-relaxed">{s.desc}</p>
            </motion.div>
          ))}
        </div>
      </section>

      {/* Catalog preview */}
      <section
        id="catalog"
        className="max-w-6xl mx-auto px-5 py-16 border-t border-panel2"
      >
        <div className="flex items-center justify-between mb-8">
          <h2 className="font-display font-700 text-2xl text-cream">
            الموبايلات المتاحة دلوقتي
          </h2>
          <TicketTag>{products.length} جهاز متاح</TicketTag>
        </div>
        {products.length === 0 ? (
          <p className="text-muted text-sm">
            مفيش أجهزة معروضة دلوقتي - كلم المحل مباشرة لمعرفة المتاح.
          </p>
        ) : (
          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {products.map((p, i) => (
              <motion.div
                key={p._id}
                initial={{ opacity: 0, y: 20 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true, margin: "-50px" }}
                transition={{ delay: i * 0.06, duration: 0.4 }}
                whileHover={{ y: -4 }}
                className="bg-panel rounded-2xl overflow-hidden border border-panel2"
              >
                <div className="aspect-video bg-panel2">
                  {p.imageUrl ? (
                    <img
                      src={getFileUrl(p.imageUrl)}
                      alt={p.name}
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    <div className="w-full h-full flex items-center justify-center text-muted text-xs">
                      مفيش صورة
                    </div>
                  )}
                </div>
                <div className="p-5">
                  <div className="flex items-start justify-between">
                    <h3 className="font-display font-700 text-cream">
                      {p.name}
                    </h3>
                    <span className="font-mono text-xs text-teal">
                      {p.condition === "new" ? "جديد" : "مستعمل"}
                    </span>
                  </div>
                  {p.brand && (
                    <p className="text-xs text-muted mt-1">{p.brand}</p>
                  )}
                  <p className="font-mono text-gold mt-3 text-lg">
                    {p.sellingPrice} جنيه
                  </p>
                </div>
              </motion.div>
            ))}
          </div>
        )}
      </section>

      {/* Contact */}
      <section
        id="contact"
        className="max-w-6xl mx-auto px-5 py-16 border-t border-panel2"
      >
        <h2 className="font-display font-700 text-2xl text-cream mb-6">
          تواصل معانا
        </h2>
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

      <footer className="border-t border-panel2 py-8">
        <div className="flex flex-col items-center gap-3 text-center">
          <p className="text-xs text-muted">
            © {new Date().getFullYear()} {storeName}
          </p>

          <p className="text-sm text-muted">تم تصميم وتطوير الموقع بواسطة</p>

          <h3
            className="text-2xl text-primary"
            style={{ fontFamily: "'Aref Ruqaa', serif" }}
          >
            عبدالرحمن فضل
          </h3>

          <a
            href="https://wa.me/201021330018"
            target="_blank"
            rel="noopener noreferrer"
            className="flex items-center gap-2 text-green-500 hover:text-green-600 transition"
          >
            <MessageCircle size={22} />
            <span>تواصل عبر واتساب</span>
          </a>
        </div>
      </footer>
    </div>
  );
}

function statusLabel(status) {
  const map = {
    received: "تم الاستلام",
    diagnosing: "جاري الفحص",
    in_repair: "قيد الإصلاح",
    ready: "جاهز للاستلام",
    delivered: "تم التسليم",
  };
  return map[status] || status;
}
