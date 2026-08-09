import { useEffect, useState } from 'react';
import api, { getFileUrl } from '../api/axios';
import ImageUploader from '../components/ImageUploader';

const EMPTY = {
  type: 'phone',
  name: '',
  brand: '',
  imei: '',
  condition: 'used',
  purchasePrice: '',
  sellingPrice: '',
  quantity: 1,
  imageUrl: '',
};

export default function Inventory() {
  const [items, setItems] = useState([]);
  const [form, setForm] = useState(EMPTY);
  const [editingId, setEditingId] = useState(null);
  const [filter, setFilter] = useState('');

  const load = () => {
    api.get('/products').then((res) => setItems(res.data)).catch((err) => console.error(err));
  };

  useEffect(() => {
    load();
  }, []);

  const handleChange = (e) => {
    setForm({ ...form, [e.target.name]: e.target.value });
  };

  const submit = async (e) => {
    e.preventDefault();
    const payload = {
      ...form,
      purchasePrice: Number(form.purchasePrice) || 0,
      sellingPrice: Number(form.sellingPrice) || 0,
      quantity: Number(form.quantity) || 1,
    };
    if (editingId) {
      await api.put(`/products/${editingId}`, payload);
    } else {
      await api.post('/products', payload);
    }
    setForm(EMPTY);
    setEditingId(null);
    load();
  };

  const edit = (item) => {
    setForm({ ...item });
    setEditingId(item._id);
  };

  const remove = async (id) => {
    if (!confirm('متأكد إنك عايز تمسح المنتج ده؟')) return;
    await api.delete(`/products/${id}`);
    load();
  };

  const markSold = async (id) => {
    await api.put(`/products/${id}`, { status: 'sold' });
    load();
  };

  const filtered = items.filter((i) =>
    i.name.toLowerCase().includes(filter.toLowerCase())
  );

  return (
    <div>
      <h1 className="font-display font-800 text-2xl text-cream mb-6">المخزون</h1>

      <form onSubmit={submit} className="bg-panel border border-panel2 rounded-2xl p-6 mb-8 grid sm:grid-cols-3 gap-4">
        <div className="sm:col-span-3">
          <ImageUploader
            label="صورة المنتج"
            value={form.imageUrl}
            onChange={(url) => setForm({ ...form, imageUrl: url })}
          />
        </div>
        <select name="type" value={form.type} onChange={handleChange} className="input">
          <option value="phone">موبايل</option>
          <option value="accessory">إكسسوار</option>
        </select>
        <input name="name" value={form.name} onChange={handleChange} placeholder="اسم المنتج" className="input" required />
        <input name="brand" value={form.brand} onChange={handleChange} placeholder="الماركة" className="input" />
        {form.type === 'phone' && (
          <input name="imei" value={form.imei} onChange={handleChange} placeholder="IMEI" className="input" />
        )}
        <select name="condition" value={form.condition} onChange={handleChange} className="input">
          <option value="used">مستعمل</option>
          <option value="new">جديد</option>
        </select>
        <input name="purchasePrice" value={form.purchasePrice} onChange={handleChange} type="number" placeholder="سعر الشراء" className="input" />
        <input name="sellingPrice" value={form.sellingPrice} onChange={handleChange} type="number" placeholder="سعر البيع" className="input" />
        {form.type === 'accessory' && (
          <input name="quantity" value={form.quantity} onChange={handleChange} type="number" placeholder="الكمية" className="input" />
        )}
        <div className="sm:col-span-3 flex gap-3">
          <button type="submit" className="bg-teal text-deep font-display font-700 px-5 py-2.5 rounded-xl">
            {editingId ? 'حفظ التعديل' : 'إضافة للمخزون'}
          </button>
          {editingId && (
            <button
              type="button"
              onClick={() => {
                setForm(EMPTY);
                setEditingId(null);
              }}
              className="text-muted text-sm"
            >
              إلغاء
            </button>
          )}
        </div>
      </form>

      <input
        value={filter}
        onChange={(e) => setFilter(e.target.value)}
        placeholder="دور باسم المنتج..."
        className="input max-w-xs mb-4"
      />

      <div className="overflow-x-auto">
        <table className="w-full text-sm">
          <thead>
            <tr className="text-muted text-right border-b border-panel2">
              <th className="py-2"></th>
              <th>الاسم</th>
              <th>النوع</th>
              <th>الحالة</th>
              <th>شراء</th>
              <th>بيع</th>
              <th>الحالة</th>
              <th></th>
            </tr>
          </thead>
          <tbody>
            {filtered.map((item) => (
              <tr key={item._id} className="border-b border-panel2/50">
                <td className="py-3">
                  {item.imageUrl ? (
                    <img src={getFileUrl(item.imageUrl)} alt={item.name} className="w-10 h-10 rounded-lg object-cover" />
                  ) : (
                    <div className="w-10 h-10 rounded-lg bg-panel2" />
                  )}
                </td>
                <td className="py-3 text-cream">{item.name}</td>
                <td className="text-muted">{item.type === 'phone' ? 'موبايل' : 'إكسسوار'}</td>
                <td className="text-muted">{item.condition === 'new' ? 'جديد' : 'مستعمل'}</td>
                <td className="font-mono text-muted">{item.purchasePrice}</td>
                <td className="font-mono text-gold">{item.sellingPrice}</td>
                <td>
                  <span className={item.status === 'in_stock' ? 'text-teal' : 'text-muted'}>
                    {item.status === 'in_stock' ? 'متاح' : item.status === 'sold' ? 'اتباع' : 'محجوز'}
                  </span>
                </td>
                <td className="text-left space-x-2 space-x-reverse">
                  {item.status === 'in_stock' && (
                    <button onClick={() => markSold(item._id)} className="text-xs text-teal">
                      اتباع
                    </button>
                  )}
                  <button onClick={() => edit(item)} className="text-xs text-gold mx-2">
                    تعديل
                  </button>
                  <button onClick={() => remove(item._id)} className="text-xs text-red-400">
                    مسح
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
