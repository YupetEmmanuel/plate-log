import { useState, useEffect, useCallback } from "react";
/* ════════════════════════════════════════════════════════
   HELPERS
════════════════════════════════════════════════════════ */
const fmt = (n) => `KES ${Number(n).toLocaleString('en-KE', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
const today = () => new Date().toISOString().split('T')[0];
const nowTime = () => new Date().toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' });
const dateLabel = () => new Date().toLocaleDateString('en-US', { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' });
const uid = () => `ORD-${String(Math.floor(Math.random() * 9000) + 1000)}`;

const STATUS_FLOW = ['pending', 'ready', 'delivered', 'paid'];
const STATUS_LABEL = { pending: 'Pending', ready: 'Ready', delivered: 'Delivered', paid: 'Paid' };

/* ════════════════════════════════════════════════════════
   STORAGE KEY
════════════════════════════════════════════════════════ */
const STORAGE_KEY = `platelog_${today()}`;
const MENU_KEY    = 'platelog_menu';

/* ════════════════════════════════════════════════════════
   ICONS
════════════════════════════════════════════════════════ */
const I = {
  Dashboard: '🏠', Orders: '📋', NewOrder: '➕', Menu: '🍽️', Export: '📁',
  Search: '🔍', Trash: '🗑', Edit: '✏️', Check: '✔', Clock: '🕐',
  Money: '💰', Plate: '🍴', Alert: '⚠️', Down: '▾', Pin: '📌',
  Truck: '🚚', Paid: '💳',
};

/* ════════════════════════════════════════════════════════
   SEED MENU
════════════════════════════════════════════════════════ */
const DEFAULT_MENU = [
  { id: 'm1', name: 'Grilled Chicken', category: 'Mains',   price: 650 },
  { id: 'm2', name: 'Beef Burger',     category: 'Mains',   price: 550 },
  { id: 'm3', name: 'Chapati (2 pcs)', category: 'Sides',   price: 80  },
  { id: 'm4', name: 'Nyama Choma',     category: 'Mains',   price: 950 },
  { id: 'm5', name: 'Fries',           category: 'Sides',   price: 180 },
  { id: 'm6', name: 'Soda',            category: 'Drinks',  price: 80  },
  { id: 'm7', name: 'Passion Juice',   category: 'Drinks',  price: 120 },
  { id: 'm8', name: 'Pilau',           category: 'Mains',   price: 280 },
];

/* ════════════════════════════════════════════════════════
   AUTO-OPEN FOLDER UTILITY
   In a real Node/Electron environment this would use the
   shell module. In the browser we trigger a CSV download
   which the OS will land in ~/Downloads — replicating the
   "open folder" intention for a web-based dev tool.
════════════════════════════════════════════════════════ */
function openDailyRecordsFolder(orders, menuItems) {
  const date = today();
  const rows = [
    ['PlateLog — Daily Records', date],
    [],
    ['Order ID', 'Customer', 'Table', 'Time', 'Items', 'Qty', 'Unit Price', 'Sub-total', 'Delivery', 'Payment Status', 'Notes'],
    ...orders.flatMap(o =>
      o.items.map((it, idx) => [
        idx === 0 ? o.id : '',
        idx === 0 ? o.customer : '',
        idx === 0 ? o.table   : '',
        idx === 0 ? o.time    : '',
        it.name,
        it.qty,
        it.price,
        it.qty * it.price,
        idx === 0 ? o.deliveryStatus : '',
        idx === 0 ? o.paymentStatus  : '',
        idx === 0 ? (o.notes || '') : '',
      ])
    ),
    [],
    ['─── SUMMARY ───'],
    ['Total Orders',       orders.length],
    ['Total Revenue',      orders.reduce((s, o) => s + o.total, 0)],
    ['Paid',               orders.filter(o => o.paymentStatus === 'paid').length],
    ['Unpaid',             orders.filter(o => o.paymentStatus !== 'paid').length],
    ['Delivered',          orders.filter(o => o.deliveryStatus === 'delivered').length],
    ['Pending / Ready',    orders.filter(o => ['pending','ready'].includes(o.deliveryStatus)).length],
    [],
    ['─── TOP ITEMS ───'],
    ...topItems(orders, menuItems).map(i => [i.name, `${i.count} sold`, fmt(i.revenue)]),
  ];

  const csv = rows.map(r => r.map(c => `"${String(c ?? '').replace(/"/g, '""')}"`).join(',')).join('\n');
  const blob = new Blob([csv], { type: 'text/csv' });
  const url  = URL.createObjectURL(blob);
  const a    = document.createElement('a');
  a.href     = url;
  a.download = `platelog_${date}.csv`;
  a.click();
  URL.revokeObjectURL(url);
  return `platelog_${date}.csv`;
}

/* ════════════════════════════════════════════════════════
   DERIVED STATS
════════════════════════════════════════════════════════ */
function topItems(orders, menuItems) {
  const counts = {};
  orders.forEach(o => o.items.forEach(it => {
    if (!counts[it.id]) counts[it.id] = { name: it.name, count: 0, revenue: 0 };
    counts[it.id].count   += it.qty;
    counts[it.id].revenue += it.qty * it.price;
  }));
  return Object.values(counts).sort((a, b) => b.count - a.count).slice(0, 6);
}

/* ════════════════════════════════════════════════════════
   TOAST COMPONENT
════════════════════════════════════════════════════════ */
function Toasts({ toasts }) {
  return (
    <div className="toast-wrap">
      {toasts.map(t => (
        <div key={t.id} className={`toast ${t.type || ''}`}>
          <span>{t.icon}</span> {t.msg}
        </div>
      ))}
    </div>
  );
}


/* ════════════════════════════════════════════════════════
   PAGE: DASHBOARD
════════════════════════════════════════════════════════ */
function PageDashboard({ orders, totalRevenue, paidRevenue, pendingOrders, deliveredOrders, unpaidOrders, top, setPage }) {
  return (
    <div className="page-enter">
      <div className="page-header">
        <h1 className="page-title">Today's <em>Overview</em></h1>
        <p className="page-sub">{dateLabel()}</p>
      </div>

      <div className="kpi-grid">
        <div className="kpi-card blue">
          <div className="kpi-icon">📋</div>
          <div className="kpi-val">{orders.length}</div>
          <div className="kpi-lbl">Orders</div>
          <div className="kpi-sub">{pendingOrders.length} pending</div>
        </div>
        <div className="kpi-card sky">
          <div className="kpi-icon">💰</div>
          <div className="kpi-val">{fmt(totalRevenue)}</div>
          <div className="kpi-lbl">Revenue</div>
          <div className="kpi-sub">{fmt(paidRevenue)} collected</div>
        </div>
        <div className="kpi-card amber">
          <div className="kpi-icon">⏳</div>
          <div className="kpi-val">{pendingOrders.length}</div>
          <div className="kpi-lbl">Pending</div>
          <div className="kpi-sub">{unpaidOrders.length} unpaid</div>
        </div>
        <div className="kpi-card green">
          <div className="kpi-icon">✅</div>
          <div className="kpi-val">{deliveredOrders.length}</div>
          <div className="kpi-lbl">Delivered</div>
          <div className="kpi-sub">{orders.filter(o => o.paymentStatus === 'paid').length} paid</div>
        </div>
      </div>

      {/* Top items */}
      <div className="card" style={{ marginBottom: 14 }}>
        <div className="section-head">
          <span className="section-title">Top Items Today</span>
        </div>
        {top.length === 0 ? (
          <div className="empty-state" style={{ padding: '28px 20px' }}>
            <div className="empty-state-icon">🍽️</div>
            <p>No items sold yet</p>
          </div>
        ) : (
          <div className="top-items">
            {top.map((item, i) => (
              <div className="top-item" key={item.name}>
                <div className="top-item-rank">{i + 1}</div>
                <div className="top-item-bar-wrap">
                  <div className="top-item-name">{item.name}</div>
                  <div className="top-item-bar-bg">
                    <div className="top-item-bar" style={{ width: `${(item.count / top[0].count) * 100}%` }} />
                  </div>
                </div>
                <div className="top-item-count">{item.count}</div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Recent orders */}
      <div className="card">
        <div className="section-head">
          <span className="section-title">Recent Orders</span>
          <button className="btn btn-ghost" style={{ minHeight: 36 }} onClick={() => setPage('orders')}>View all →</button>
        </div>
        {orders.length === 0 ? (
          <div className="empty-state" style={{ padding: '28px 20px' }}>
            <div className="empty-state-icon">📋</div>
            <h3>No orders yet</h3>
            <p>Tap + to log your first order</p>
          </div>
        ) : (
          <div style={{ overflowX: 'auto' }}>
            <table className="pl-table">
              <thead>
                <tr><th>Order</th><th>Customer</th><th>Total</th><th>Status</th></tr>
              </thead>
              <tbody>
                {orders.slice(0, 6).map(o => (
                  <tr key={o.id} style={{ cursor: 'pointer' }} onClick={() => setPage('orders')}>
                    <td><span style={{ fontWeight: 600, color: 'var(--sinatra)' }}>{o.id}</span></td>
                    <td>{o.customer}</td>
                    <td><span style={{ fontWeight: 600 }}>{fmt(o.total)}</span></td>
                    <td><span className={`badge badge-${o.deliveryStatus}`}>{STATUS_LABEL[o.deliveryStatus]}</span></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}

/* ════════════════════════════════════════════════════════
   PAGE: ORDERS
════════════════════════════════════════════════════════ */
function PageOrders({ orders, filteredOrders, pendingOrders, deliveredOrders, unpaidOrders, filter, setFilter, search, setSearch, expandedId, setExpandedId, updateOrder, deleteOrder, setShowModal }) {
  return (
    <div className="page-enter">
      <div className="page-header" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 10 }}>
        <div>
          <h1 className="page-title">Orders</h1>
          <p className="page-sub">{filteredOrders.length} of {orders.length} today</p>
        </div>
        {/* Show button on desktop; FAB handles it on mobile */}
        <button className="btn btn-primary" id="desktop-new-order" onClick={() => setShowModal(true)}>
          ➕ New Order
        </button>
      </div>

      {/* Horizontal scroll filter chips */}
      <div className="orders-toolbar">
        {[
          { key: 'all',       label: `All (${orders.length})` },
          { key: 'pending',   label: `Pending (${pendingOrders.length})` },
          { key: 'delivered', label: `Delivered (${deliveredOrders.length})` },
          { key: 'unpaid',    label: `Unpaid (${unpaidOrders.length})` },
          { key: 'paid',      label: `Paid (${orders.filter(o => o.paymentStatus === 'paid').length})` },
        ].map(f => (
          <button key={f.key} className={`filter-chip ${filter === f.key ? 'active' : ''}`} onClick={() => setFilter(f.key)}>
            {f.label}
          </button>
        ))}
      </div>

      {/* Search */}
      <div className="search-wrap">
        <span className="search-icon">🔍</span>
        <input
          className="pl-input"
          placeholder="Search name or ID…"
          value={search}
          onChange={e => setSearch(e.target.value)}
        />
      </div>

      {filteredOrders.length === 0 ? (
        <div className="card">
          <div className="empty-state">
            <div className="empty-state-icon">🔍</div>
            <h3>No orders match</h3>
            <p>Try a different filter or search</p>
          </div>
        </div>
      ) : (
        <div className="orders-list">
          {filteredOrders.map(o => (
            <div className="order-card" key={o.id}>
              <div className="order-card-head" onClick={() => setExpandedId(expandedId === o.id ? null : o.id)}>
                <div style={{ flex: 1, minWidth: 0 }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                    <span className="order-id">{o.id}</span>
                    <span className={`order-expand-icon ${expandedId === o.id ? 'open' : ''}`}>▾</span>
                  </div>
                  <div className="order-badges">
                    <span className={`badge badge-${o.deliveryStatus}`}>{STATUS_LABEL[o.deliveryStatus]}</span>
                    <span className={`badge badge-${o.paymentStatus}`}>{o.paymentStatus === 'paid' ? 'Paid' : 'Unpaid'}</span>
                  </div>
                  <div className="order-customer">
                    👤 {o.customer} · {o.deliveryType === 'delivery' ? '🚚 Delivery' : o.locationType === 'room' ? `🛏 Room ${o.table}` : o.locationType === 'ref' ? `📞 ${o.table}` : `🪑 Table ${o.table}`}
                  </div>
                </div>
                <div className="order-card-meta">
                  <span className="order-time">🕐 {o.time}</span>
                  <span className="order-amount">{fmt(o.total)}</span>
                </div>
              </div>

              {expandedId === o.id && (
                <div className="order-card-body">
                  {o.notes && <div className="order-notes">📌 {o.notes}</div>}

                  <div className="order-items-detail">
                    {o.items.map((it, i) => (
                      <div className="oi-row" key={i}>
                        <span>{it.qty}× {it.name}</span>
                        <span>{fmt(it.qty * it.price)}</span>
                      </div>
                    ))}
                    <div className="oi-row" style={{ borderTop: '1px solid var(--ivory-2)', paddingTop: 8, marginTop: 4 }}>
                      <strong>Total</strong>
                      <strong style={{ color: 'var(--sinatra)', fontSize: 15 }}>{fmt(o.total)}</strong>
                    </div>
                  </div>

                  <div className="order-card-actions">
                    <div className="action-row">
                      <span className="action-label">Delivery</span>
                      <select className="status-select" value={o.deliveryStatus} onChange={e => updateOrder(o.id, 'deliveryStatus', e.target.value)}>
                        {STATUS_FLOW.map(s => <option key={s} value={s}>{STATUS_LABEL[s]}</option>)}
                      </select>
                    </div>
                    <div className="action-row">
                      <span className="action-label">Payment</span>
                      <select className="status-select" value={o.paymentStatus} onChange={e => updateOrder(o.id, 'paymentStatus', e.target.value)}>
                        <option value="unpaid">Unpaid</option>
                        <option value="paid">Paid ✓</option>
                      </select>
                    </div>
                    <button className="btn btn-danger" style={{ alignSelf: 'flex-start' }} onClick={() => deleteOrder(o.id)}>
                      🗑 Remove
                    </button>
                  </div>
                </div>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

/* ════════════════════════════════════════════════════════
   PAGE: MENU
════════════════════════════════════════════════════════ */
function PageMenu({ menuItems, newMenu, setNewMenu, addMenuItem, deleteMenuItem, soldCount }) {
  return (
    <div className="page-enter">
      <div className="page-header">
        <h1 className="page-title">Menu <em>Items</em></h1>
        <p className="page-sub">Manage items — they appear when creating orders</p>
      </div>

      <div className="add-menu-form">
        <div className="form-group">
          <label className="form-label">Item Name</label>
          <input className="pl-input" placeholder="e.g. Fish & Chips" value={newMenu.name}
            onChange={e => setNewMenu(p => ({ ...p, name: e.target.value }))}
            onKeyDown={e => e.key === 'Enter' && addMenuItem()} />
        </div>
        <div className="form-group">
          <label className="form-label">Category</label>
          <input className="pl-input" placeholder="Mains, Drinks…" value={newMenu.category}
            onChange={e => setNewMenu(p => ({ ...p, category: e.target.value }))} />
        </div>
        <div className="form-group">
          <label className="form-label">Price (KES)</label>
          <input className="pl-input" type="number" placeholder="0" value={newMenu.price}
            onChange={e => setNewMenu(p => ({ ...p, price: e.target.value }))} />
        </div>
        <button className="btn btn-primary" onClick={addMenuItem} disabled={!newMenu.name || !newMenu.price}>
          ➕ Add
        </button>
      </div>

      <div className="menu-grid">
        {menuItems.map(m => (
          <div className="menu-item-card" key={m.id}>
            <div className="menu-item-cat">{m.category}</div>
            <div className="menu-item-name">{m.name}</div>
            <div className="menu-item-price">{fmt(m.price)}</div>
            <div className="menu-item-sold">Sold: <strong>{soldCount(m.id)}</strong></div>
            <button className="btn btn-danger" style={{ marginTop: 8, alignSelf: 'flex-start', minHeight: 36, fontSize: 11 }} onClick={() => deleteMenuItem(m.id)}>
              🗑 Remove
            </button>
          </div>
        ))}
      </div>
    </div>
  );
}

/* ════════════════════════════════════════════════════════
   MODAL: NEW ORDER  (bottom sheet on mobile)
════════════════════════════════════════════════════════ */
function OrderModal({ form, setForm, orderItems, setOrderItems, newItem, setNewItem, menuItems, addItemToOrder, submitOrder, onClose }) {
  const orderTotal = orderItems.reduce((s, i) => s + i.qty * i.price, 0);

  return (
    <div className="modal-backdrop" onClick={e => e.target === e.currentTarget && onClose()}>
      <div className="modal">
        <div className="modal-handle" />
        <div className="modal-head">
          <span className="modal-title">New Order</span>
          <button className="btn btn-ghost" style={{ minHeight: 36 }} onClick={onClose}>✕</button>
        </div>

        <div className="modal-body">
          {/* Fields */}
          <div className="order-form-fields">
            <div className="form-group">
              <label className="form-label">Customer Name *</label>
              <input className="pl-input" placeholder="e.g. John Kamau"
                value={form.customer} onChange={e => setForm(p => ({ ...p, customer: e.target.value }))} />
            </div>
            <div className="form-group">
              <label className="form-label">Table / Ref / Room Number</label>
              <input className="pl-input" placeholder="Table 4 / Room 101 / Phone"
                value={form.table} onChange={e => setForm(p => ({ ...p, table: e.target.value }))} />
            </div>
            <div className="form-group span-2">
              <label className="form-label">Order Type</label>
              <select className="pl-select" value={form.deliveryType}
                onChange={e => setForm(p => ({ ...p, deliveryType: e.target.value }))}>
                <option value="dine-in">🪑 Dine In</option>
                <option value="delivery">🚚 Delivery</option>
                <option value="takeaway">🛍 Takeaway</option>
              </select>
            </div>
            <div className="form-group span-2">
              <label className="form-label">Notes</label>
              <input className="pl-input" placeholder="Special instructions…"
                value={form.notes} onChange={e => setForm(p => ({ ...p, notes: e.target.value }))} />
            </div>
          </div>

          {/* Items */}
          <div>
            <label className="form-label" style={{ display: 'block', marginBottom: 10 }}>Order Items *</label>
            <div className="order-items-list">
              {orderItems.map(it => (
                <div className="order-item-row" key={it.id}>
                  <span className="item-name">{it.name}</span>
                  <input className="pl-input" type="number" min="1" value={it.qty}
                    onChange={e => setOrderItems(prev => prev.map(x => x.id === it.id ? { ...x, qty: Number(e.target.value) } : x))} />
                  <span className="item-sub">{fmt(it.qty * it.price)}</span>
                  <button className="btn-icon-sm" style={{ width: 36, height: 36 }}
                    onClick={() => setOrderItems(prev => prev.filter(x => x.id !== it.id))}>✕</button>
                </div>
              ))}
            </div>

            <div className="add-item-row">
              <select className="pl-select" value={newItem.id} onChange={e => setNewItem(p => ({ ...p, id: e.target.value }))}>
                <option value="">— Select item —</option>
                {menuItems.map(m => <option key={m.id} value={m.id}>{m.name} ({fmt(m.price)})</option>)}
              </select>
              <input className="pl-input" type="number" min="1" value={newItem.qty}
                onChange={e => setNewItem(p => ({ ...p, qty: Number(e.target.value) }))} />
              <button className="btn btn-sky" disabled={!newItem.id} onClick={addItemToOrder}
                style={{ minHeight: 'var(--tap)', padding: '0 14px', flexShrink: 0 }}>
                ➕
              </button>
            </div>
          </div>

          {orderItems.length > 0 && (
            <div className="order-total-row">
              <span className="order-total-label">Order Total</span>
              <span className="order-total-val">{fmt(orderTotal)}</span>
            </div>
          )}
        </div>

        <div className="modal-foot">
          <button className="btn btn-ghost" onClick={onClose}>Cancel</button>
          <button className="btn btn-primary" disabled={!form.customer.trim() || orderItems.length === 0} onClick={submitOrder}>
            ✔ Place Order
          </button>
        </div>
      </div>
    </div>
  );
}

/* ════════════════════════════════════════════════════════
   MAIN APP
════════════════════════════════════════════════════════ */
export default function App() {
  const [orders, setOrders] = useState(() => {
    try { return JSON.parse(localStorage.getItem(STORAGE_KEY)) || []; }
    catch { return []; }
  });
  const [menuItems, setMenuItems] = useState(() => {
    try { return JSON.parse(localStorage.getItem(MENU_KEY)) || DEFAULT_MENU; }
    catch { return DEFAULT_MENU; }
  });

  const [page, setPage]             = useState('dashboard');
  const [showModal, setShowModal]   = useState(false);
  const [expandedId, setExpandedId] = useState(null);
  const [filter, setFilter]         = useState('all');
  const [search, setSearch]         = useState('');
  const [toasts, setToasts]         = useState([]);

  const [form, setForm] = useState({ customer: '', table: '', locationType: 'table', notes: '', deliveryType: 'dine-in' });
  const [orderItems, setOrderItems] = useState([]);
  const [newItem, setNewItem]       = useState({ id: '', qty: 1 });
  const [newMenu, setNewMenu]       = useState({ name: '', category: '', price: '' });

  useEffect(() => { localStorage.setItem(STORAGE_KEY, JSON.stringify(orders)); }, [orders]);
  useEffect(() => { localStorage.setItem(MENU_KEY, JSON.stringify(menuItems)); }, [menuItems]);

  const toast = useCallback((msg, type = '', icon = '✅') => {
    const id = Date.now();
    setToasts(t => [...t, { id, msg, type, icon }]);
    setTimeout(() => setToasts(t => t.filter(x => x.id !== id)), 3000);
  }, []);

  /* ── Derived */
  const totalRevenue    = orders.reduce((s, o) => s + o.total, 0);
  const pendingOrders   = orders.filter(o => ['pending', 'ready'].includes(o.deliveryStatus));
  const deliveredOrders = orders.filter(o => o.deliveryStatus === 'delivered');
  const unpaidOrders    = orders.filter(o => o.paymentStatus !== 'paid');
  const paidRevenue     = orders.filter(o => o.paymentStatus === 'paid').reduce((s, o) => s + o.total, 0);
  const top             = topItems(orders, menuItems);

  const filteredOrders = orders.filter(o => {
    if (filter === 'pending')   return ['pending', 'ready'].includes(o.deliveryStatus);
    if (filter === 'delivered') return o.deliveryStatus === 'delivered';
    if (filter === 'unpaid')    return o.paymentStatus !== 'paid';
    if (filter === 'paid')      return o.paymentStatus === 'paid';
    return true;
  }).filter(o =>
    !search || o.customer.toLowerCase().includes(search.toLowerCase()) || o.id.toLowerCase().includes(search.toLowerCase())
  );

  const soldCount = (menuId) => orders.reduce((s, o) => {
    const it = o.items.find(x => x.id === menuId);
    return s + (it ? it.qty : 0);
  }, 0);

  /* ── Actions */
  const addItemToOrder = () => {
    const menu = menuItems.find(m => m.id === newItem.id);
    if (!menu) return;
    setOrderItems(prev => {
      const existing = prev.find(x => x.id === menu.id);
      if (existing) return prev.map(x => x.id === menu.id ? { ...x, qty: x.qty + Number(newItem.qty) } : x);
      return [...prev, { id: menu.id, name: menu.name, price: menu.price, qty: Number(newItem.qty) }];
    });
    setNewItem({ id: '', qty: 1 });
  };

  const submitOrder = () => {
    if (!form.customer.trim() || orderItems.length === 0) return;
    const order = {
      id: uid(), date: today(), time: nowTime(),
      customer: form.customer.trim(),
      table: form.table.trim() || '—',
      locationType: form.locationType,
      notes: form.notes.trim(),
      deliveryType: form.deliveryType,
      deliveryStatus: 'pending',
      paymentStatus: 'unpaid',
      items: orderItems,
      total: orderItems.reduce((s, i) => s + i.qty * i.price, 0),
    };
    setOrders(prev => [order, ...prev]);
    setForm({ customer: '', table: '', locationType: 'table', notes: '', deliveryType: 'dine-in' });
    setOrderItems([]);
    setShowModal(false);
    setPage('orders');
    toast(`Order ${order.id} created`, 'success', '🍽️');
  };

  const updateOrder = (id, key, val) => {
    setOrders(prev => prev.map(o => o.id === id ? { ...o, [key]: val } : o));
    if (key === 'paymentStatus' && val === 'paid') toast('Payment recorded!', 'success', '💳');
    if (key === 'deliveryStatus' && val === 'delivered') toast('Order delivered!', 'success', '🚚');
  };

  const deleteOrder = (id) => {
    setOrders(prev => prev.filter(o => o.id !== id));
    toast('Order removed', 'warn', '🗑');
  };

  const addMenuItem = () => {
    if (!newMenu.name.trim() || !newMenu.price) return;
    const item = { id: `m${Date.now()}`, name: newMenu.name.trim(), category: newMenu.category || 'General', price: Number(newMenu.price) };
    setMenuItems(prev => [...prev, item]);
    setNewMenu({ name: '', category: '', price: '' });
    toast(`${item.name} added`, 'success', '✅');
  };

  const deleteMenuItem = (id) => {
    setMenuItems(prev => prev.filter(m => m.id !== id));
  };

  const handleExport = () => {
    const file = openDailyRecordsFolder(orders, menuItems);
    toast(`Exported → ${file}`, 'success', '📁');
  };

  /* ── Tab definitions */
  const tabs = [
    { key: 'dashboard', icon: '🏠', label: 'Home',   badge: null },
    { key: 'orders',    icon: '📋', label: 'Orders', badge: pendingOrders.length || null },
    { key: 'menu',      icon: '🍽️', label: 'Menu',   badge: null },
    { key: 'export',    icon: '📁', label: 'Export', badge: null },
  ];

  const handleTabClick = (key) => {
    if (key === 'export') { handleExport(); return; }
    setPage(key);
    setFilter('all');
  };

  return (
    <>
      
      <Toasts toasts={toasts} />

      {showModal && (
        <OrderModal
          form={form} setForm={setForm}
          orderItems={orderItems} setOrderItems={setOrderItems}
          newItem={newItem} setNewItem={setNewItem}
          menuItems={menuItems}
          addItemToOrder={addItemToOrder}
          submitOrder={submitOrder}
          onClose={() => setShowModal(false)}
        />
      )}

      <div className="pl-shell">

        {/* ── TOP NAV ── */}
        <header className="pl-nav">
          <div className="pl-logo">
            <div className="pl-logo-icon">🍴</div>
            Plate<em>Log</em>
          </div>
          <div className="pl-nav-date">📅 {dateLabel()}</div>
          <div className="pl-nav-actions">
            <button className="btn btn-sky" style={{ fontSize: 12, padding: '0 12px', minHeight: 36 }} onClick={handleExport}>
              📁
            </button>
            <button className="btn btn-primary" style={{ fontSize: 12, padding: '0 14px', minHeight: 36 }} onClick={() => setShowModal(true)}>
              ➕ Order
            </button>
          </div>
        </header>

        {/* ── DESKTOP SIDEBAR (hidden on mobile via CSS) ── */}
        <aside className="pl-sidebar">
          <div className="sidebar-label">Navigation</div>
          {[
            { key: 'dashboard', icon: '🏠', label: 'Dashboard' },
            { key: 'orders',    icon: '📋', label: 'All Orders', count: orders.length },
          ].map(n => (
            <button key={n.key} className={`nav-item ${page === n.key ? 'active' : ''}`} onClick={() => setPage(n.key)}>
              <span className="nav-item-icon">{n.icon}</span>
              {n.label}
              {n.count !== undefined && <span className="nav-badge-count">{n.count}</span>}
            </button>
          ))}

          <div className="sidebar-divider" />
          <div className="sidebar-label">Order Status</div>
          {[
            { icon: '⏳', label: 'Pending',   count: pendingOrders.length,   cc: 'amber', f: 'pending'   },
            { icon: '🚚', label: 'Delivered', count: deliveredOrders.length, cc: 'green', f: 'delivered' },
            { icon: '💳', label: 'Unpaid',    count: unpaidOrders.length,    cc: 'amber', f: 'unpaid'    },
            { icon: '✅', label: 'Paid',      count: orders.filter(o => o.paymentStatus === 'paid').length, cc: 'green', f: 'paid' },
          ].map(n => (
            <button key={n.label} className={`nav-item ${page === 'orders' && filter === n.f ? 'active' : ''}`}
              onClick={() => { setPage('orders'); setFilter(n.f); }}>
              <span className="nav-item-icon">{n.icon}</span>
              {n.label}
              <span className={`nav-badge-count ${n.cc}`}>{n.count}</span>
            </button>
          ))}

          <div className="sidebar-divider" />
          <div className="sidebar-label">Management</div>
          <button className={`nav-item ${page === 'menu' ? 'active' : ''}`} onClick={() => setPage('menu')}>
            <span className="nav-item-icon">🍽️</span>
            Menu Items
            <span className="nav-badge-count">{menuItems.length}</span>
          </button>

          <button className="export-btn" onClick={handleExport}>
            📁 Export Today's Records
          </button>
        </aside>

        {/* ── MAIN ── */}
        <main className="pl-main">
          {page === 'dashboard' && (
            <PageDashboard
              orders={orders} totalRevenue={totalRevenue} paidRevenue={paidRevenue}
              pendingOrders={pendingOrders} deliveredOrders={deliveredOrders}
              unpaidOrders={unpaidOrders} top={top} setPage={setPage}
            />
          )}
          {page === 'orders' && (
            <PageOrders
              orders={orders} filteredOrders={filteredOrders}
              pendingOrders={pendingOrders} deliveredOrders={deliveredOrders}
              unpaidOrders={unpaidOrders} filter={filter} setFilter={setFilter}
              search={search} setSearch={setSearch}
              expandedId={expandedId} setExpandedId={setExpandedId}
              updateOrder={updateOrder} deleteOrder={deleteOrder}
              setShowModal={setShowModal}
            />
          )}
          {page === 'menu' && (
            <PageMenu
              menuItems={menuItems} newMenu={newMenu} setNewMenu={setNewMenu}
              addMenuItem={addMenuItem} deleteMenuItem={deleteMenuItem}
              soldCount={soldCount}
            />
          )}
        </main>

        {/* ── BOTTOM TAB BAR (mobile only) ── */}
        <nav className="bottom-tabs">
          {tabs.map(t => (
            <button key={t.key} className={`tab-btn ${page === t.key ? 'active' : ''}`} onClick={() => handleTabClick(t.key)}>
              {t.badge > 0 && <span className="tab-btn-badge">{t.badge}</span>}
              <span className="tab-btn-icon">{t.icon}</span>
              <span className="tab-btn-label">{t.label}</span>
            </button>
          ))}
        </nav>

        {/* ── FAB (mobile only) ── */}
        <button className="fab" onClick={() => setShowModal(true)} aria-label="New Order">＋</button>
      </div>
    </>
  );
}
