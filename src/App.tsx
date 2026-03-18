import React, { useState, useEffect, useMemo } from 'react';
import { 
  Plus, 
  Minus, 
  Search, 
  Package, 
  ArrowUpRight, 
  ArrowDownRight, 
  Filter, 
  LogOut, 
  LayoutDashboard,
  AlertCircle,
  Loader2,
  X,
  CheckCircle2
} from 'lucide-react';
import { 
  collection, 
  addDoc, 
  updateDoc, 
  doc, 
  onSnapshot, 
  query, 
  where, 
  orderBy, 
  getDoc,
  runTransaction,
  Timestamp
} from 'firebase/firestore';
import { 
  signInWithPopup, 
  GoogleAuthProvider, 
  onAuthStateChanged, 
  signOut,
  User
} from 'firebase/auth';
import { motion, AnimatePresence } from 'motion/react';
import { clsx, type ClassValue } from 'clsx';
import { twMerge } from 'tailwind-merge';

import { db, auth, OperationType, handleFirestoreError } from './firebase';
import { SKU, Transaction } from './types';
import { ErrorBoundary } from './components/ErrorBoundary';

// Utility for tailwind classes
function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

// --- Components ---

const Button = ({ 
  children, 
  className, 
  variant = 'primary', 
  isLoading,
  ...props 
}: React.ButtonHTMLAttributes<HTMLButtonElement> & { variant?: 'primary' | 'secondary' | 'danger' | 'ghost', isLoading?: boolean }) => {
  const variants = {
    primary: 'bg-black text-white hover:bg-zinc-800',
    secondary: 'bg-white text-black border border-zinc-200 hover:bg-zinc-50',
    danger: 'bg-red-600 text-white hover:bg-red-700',
    ghost: 'bg-transparent text-zinc-600 hover:bg-zinc-100'
  };

  return (
    <button 
      className={cn(
        'px-4 py-2 rounded-lg font-medium transition-all flex items-center justify-center gap-2 disabled:opacity-50 disabled:cursor-not-allowed',
        variants[variant],
        className
      )}
      disabled={isLoading}
      {...props}
    >
      {isLoading && <Loader2 className="w-4 h-4 animate-spin" />}
      {children}
    </button>
  );
};

const Input = ({ label, error, ...props }: React.InputHTMLAttributes<HTMLInputElement> & { label?: string, error?: string }) => (
  <div className="space-y-1 w-full">
    {label && <label className="text-xs font-semibold text-zinc-500 uppercase tracking-wider">{label}</label>}
    <input 
      className={cn(
        "w-full px-4 py-2 bg-zinc-50 border border-zinc-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-black/5 focus:border-black transition-all",
        error && "border-red-500 focus:ring-red-500/5 focus:border-red-500"
      )}
      {...props}
    />
    {error && <p className="text-xs text-red-500 mt-1">{error}</p>}
  </div>
);

const Select = ({ label, options, ...props }: React.SelectHTMLAttributes<HTMLSelectElement> & { label?: string, options: { value: string, label: string }[] }) => (
  <div className="space-y-1 w-full">
    {label && <label className="text-xs font-semibold text-zinc-500 uppercase tracking-wider">{label}</label>}
    <select 
      className="w-full px-4 py-2 bg-zinc-50 border border-zinc-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-black/5 focus:border-black transition-all appearance-none"
      {...props}
    >
      {options.map(opt => <option key={opt.value} value={opt.value}>{opt.label}</option>)}
    </select>
  </div>
);

// --- Main App ---

export default function App() {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);
  const [skus, setSkus] = useState<SKU[]>([]);
  const [transactions, setTransactions] = useState<Transaction[]>([]);
  const [isAuthReady, setIsAuthReady] = useState(false);

  // UI State
  const [activeTab, setActiveTab] = useState<'dashboard' | 'inventory' | 'inbound' | 'outbound'>('dashboard');
  const [searchQuery, setSearchQuery] = useState('');
  const [filters, setFilters] = useState({
    category: '全部',
    color: '全部',
    size: '全部'
  });

  // Auth Listener
  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (u) => {
      setUser(u);
      setLoading(false);
      setIsAuthReady(true);
    });
    return unsubscribe;
  }, []);

  // Data Listeners
  useEffect(() => {
    if (!user || !isAuthReady) return;

    const skusQuery = query(collection(db, 'skus'), orderBy('updatedAt', 'desc'));
    const unsubSkus = onSnapshot(skusQuery, (snapshot) => {
      setSkus(snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as SKU)));
    }, (err) => handleFirestoreError(err, OperationType.LIST, 'skus'));

    const transQuery = query(collection(db, 'transactions'), orderBy('timestamp', 'desc'), where('userId', '==', user.uid));
    const unsubTrans = onSnapshot(transQuery, (snapshot) => {
      setTransactions(snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as Transaction)));
    }, (err) => handleFirestoreError(err, OperationType.LIST, 'transactions'));

    return () => {
      unsubSkus();
      unsubTrans();
    };
  }, [user, isAuthReady]);

  const handleLogin = async () => {
    try {
      const provider = new GoogleAuthProvider();
      await signInWithPopup(auth, provider);
    } catch (error) {
      console.error('Login failed', error);
    }
  };

  const handleLogout = () => signOut(auth);

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-zinc-50">
        <Loader2 className="w-8 h-8 animate-spin text-zinc-400" />
      </div>
    );
  }

  if (!user) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-white p-4 overflow-hidden relative">
        {/* Background decorative elements */}
        <div className="absolute top-[-10%] left-[-10%] w-[40%] h-[40%] bg-zinc-100 rounded-full blur-3xl opacity-50" />
        <div className="absolute bottom-[-10%] right-[-10%] w-[40%] h-[40%] bg-zinc-100 rounded-full blur-3xl opacity-50" />
        
        <motion.div 
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          className="max-w-md w-full bg-white rounded-4xl shadow-[0_32px_64px_-16px_rgba(0,0,0,0.08)] p-12 text-center border border-zinc-100 relative z-10"
        >
          <div className="w-20 h-20 bg-black rounded-2xl flex items-center justify-center mx-auto mb-8 shadow-2xl shadow-black/20">
            <Package className="text-white w-10 h-10" />
          </div>
          <h1 className="text-4xl font-bold text-zinc-900 mb-3 tracking-tight">智能库存管理</h1>
          <p className="text-zinc-500 mb-10 text-lg">专业的仓库数字化运营平台</p>
          <Button onClick={handleLogin} className="w-full py-5 text-lg rounded-2xl bg-black hover:bg-zinc-800 transition-all shadow-lg hover:shadow-xl hover:-translate-y-0.5">
            <img src="https://www.gstatic.com/firebase/anonymous-scan.png" className="w-6 h-6 mr-2 hidden" alt="" />
            使用 Google 账号登录
          </Button>
          <p className="mt-8 text-xs text-zinc-400 font-medium uppercase tracking-widest">Powered by Google AI Studio</p>
        </motion.div>
      </div>
    );
  }

  return (
    <ErrorBoundary>
      <div className="min-h-screen bg-zinc-50 flex">
        {/* Sidebar */}
        <aside className="w-72 bg-white border-r border-zinc-200 flex flex-col fixed h-full z-10 shadow-sm">
          <div className="p-8 pb-12 flex items-center gap-3">
            <div className="w-10 h-10 bg-black rounded-xl flex items-center justify-center shadow-lg shadow-black/10">
              <Package className="text-white w-6 h-6" />
            </div>
            <span className="font-bold text-xl tracking-tight text-zinc-900">智能库存</span>
          </div>

          <nav className="flex-1 px-4 space-y-1">
            <SidebarItem 
              icon={<LayoutDashboard className="w-5 h-5" />} 
              label="控制面板" 
              active={activeTab === 'dashboard'} 
              onClick={() => setActiveTab('dashboard')} 
            />
            <SidebarItem 
              icon={<Search className="w-5 h-5" />} 
              label="库存查询" 
              active={activeTab === 'inventory'} 
              onClick={() => setActiveTab('inventory')} 
            />
            <div className="pt-4 pb-2 px-4">
              <span className="text-[10px] font-bold text-zinc-400 uppercase tracking-[0.2em]">仓库操作</span>
            </div>
            <SidebarItem 
              icon={<Plus className="w-5 h-5" />} 
              label="入库登记" 
              active={activeTab === 'inbound'} 
              onClick={() => setActiveTab('inbound')} 
            />
            <SidebarItem 
              icon={<Minus className="w-5 h-5" />} 
              label="出库登记" 
              active={activeTab === 'outbound'} 
              onClick={() => setActiveTab('outbound')} 
            />
          </nav>

          <div className="p-6 border-t border-zinc-100 bg-zinc-50/50">
            <div className="flex items-center gap-3 mb-6 px-2">
              <div className="relative">
                <img src={user.photoURL || ''} alt="" className="w-10 h-10 rounded-full border-2 border-white shadow-sm" />
                <div className="absolute bottom-0 right-0 w-3 h-3 bg-emerald-500 border-2 border-white rounded-full" />
              </div>
              <div className="overflow-hidden">
                <p className="text-sm font-bold text-zinc-900 truncate">{user.displayName}</p>
                <p className="text-[10px] text-zinc-400 font-medium truncate uppercase tracking-wider">管理员</p>
              </div>
            </div>
            <Button variant="ghost" onClick={handleLogout} className="w-full justify-start text-zinc-500 hover:bg-red-50 hover:text-red-600 rounded-xl transition-colors">
              <LogOut className="w-4 h-4" />
              <span className="text-sm">退出登录</span>
            </Button>
          </div>
        </aside>

        {/* Main Content */}
        <main className="flex-1 ml-72 p-12">
          <AnimatePresence mode="wait">
            {activeTab === 'dashboard' && (
              <DashboardView key="dashboard" skus={skus} transactions={transactions} />
            )}
            {activeTab === 'inventory' && (
              <InventoryView 
                key="inventory" 
                skus={skus} 
                searchQuery={searchQuery} 
                setSearchQuery={setSearchQuery}
                filters={filters}
                setFilters={setFilters}
              />
            )}
            {activeTab === 'inbound' && (
              <InboundView key="inbound" skus={skus} user={user} />
            )}
            {activeTab === 'outbound' && (
              <OutboundView key="outbound" skus={skus} user={user} />
            )}
          </AnimatePresence>
        </main>
      </div>
    </ErrorBoundary>
  );
}

// --- Sub-Views ---

function SidebarItem({ icon, label, active, onClick }: { icon: React.ReactNode, label: string, active: boolean, onClick: () => void }) {
  return (
    <button 
      onClick={onClick}
      className={cn(
        "w-full flex items-center gap-4 px-4 py-3 rounded-xl transition-all font-medium",
        active ? "bg-black text-white shadow-lg shadow-black/10" : "text-zinc-500 hover:bg-zinc-100 hover:text-zinc-900"
      )}
    >
      {icon}
      {label}
    </button>
  );
}

function DashboardView({ skus, transactions, key }: { skus: SKU[], transactions: Transaction[], key?: string }) {
  const stats = useMemo(() => {
    const totalStock = skus.reduce((acc, sku) => acc + sku.currentStock, 0);
    const lowStockCount = skus.filter(sku => sku.currentStock < 10).length;
    const todayTrans = transactions.filter(t => new Date(t.timestamp).toDateString() === new Date().toDateString()).length;
    
    return [
      { label: '总库存量', value: totalStock.toLocaleString(), icon: <Package className="w-5 h-5" />, color: 'bg-blue-50 text-blue-600' },
      { label: '低库存预警', value: lowStockCount, icon: <AlertCircle className="w-5 h-5" />, color: 'bg-orange-50 text-orange-600' },
      { label: '今日交易数', value: todayTrans, icon: <ArrowUpRight className="w-5 h-5" />, color: 'bg-emerald-50 text-emerald-600' },
      { label: 'SKU 总数', value: skus.length, icon: <LayoutDashboard className="w-5 h-5" />, color: 'bg-purple-50 text-purple-600' },
    ];
  }, [skus, transactions]);

  return (
    <motion.div 
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -20 }}
      className="space-y-10"
    >
      <header className="flex items-center justify-between">
        <div>
          <h2 className="text-4xl font-bold tracking-tight text-zinc-900">控制面板</h2>
          <p className="text-zinc-500 mt-2 text-lg">仓库实时运营状态概览</p>
        </div>
        <div className="flex items-center gap-3 bg-white px-4 py-2 rounded-2xl border border-zinc-200 shadow-sm">
          <div className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
          <span className="text-sm font-medium text-zinc-600">实时同步中</span>
        </div>
      </header>

      <div className="grid grid-cols-4 gap-6">
        {stats.map((stat, i) => (
          <div key={i} className="bg-white p-8 rounded-4xl border border-zinc-100 shadow-[0_8px_30px_rgb(0,0,0,0.02)] hover:shadow-[0_8px_30px_rgb(0,0,0,0.04)] transition-all group">
            <div className={cn("w-12 h-12 rounded-2xl flex items-center justify-center mb-6 transition-transform group-hover:scale-110", stat.color)}>
              {stat.icon}
            </div>
            <p className="text-zinc-400 text-xs font-bold uppercase tracking-widest">{stat.label}</p>
            <p className="text-4xl font-bold mt-2 tracking-tight">{stat.value}</p>
          </div>
        ))}
      </div>

      <div className="grid grid-cols-5 gap-8">
        <div className="col-span-3 bg-white rounded-4xl border border-zinc-100 shadow-[0_8px_30px_rgb(0,0,0,0.02)] p-10">
          <div className="flex items-center justify-between mb-8">
            <h3 className="text-xl font-bold text-zinc-900">最近交易活动</h3>
            <Button variant="ghost" className="text-xs font-bold uppercase tracking-widest text-zinc-400">查看全部</Button>
          </div>
          <div className="space-y-3">
            {transactions.slice(0, 6).map((t, i) => {
              const sku = skus.find(s => s.id === t.skuId);
              return (
                <div key={i} className="flex items-center justify-between p-4 rounded-2xl bg-zinc-50/50 hover:bg-zinc-50 transition-colors border border-transparent hover:border-zinc-100">
                  <div className="flex items-center gap-4">
                    <div className={cn("w-10 h-10 rounded-xl flex items-center justify-center shadow-sm", t.type === 'IN' ? 'bg-emerald-50 text-emerald-600' : 'bg-red-50 text-red-600')}>
                      {t.type === 'IN' ? <ArrowDownRight className="w-5 h-5" /> : <ArrowUpRight className="w-5 h-5" />}
                    </div>
                    <div>
                      <p className="font-bold text-sm text-zinc-900">{sku?.name || '未知 SKU'}</p>
                      <p className="text-[10px] text-zinc-400 font-medium uppercase tracking-wider">{new Date(t.timestamp).toLocaleTimeString()} • {sku?.skuCode}</p>
                    </div>
                  </div>
                  <div className="text-right">
                    <p className={cn("font-bold text-lg", t.type === 'IN' ? 'text-emerald-600' : 'text-red-600')}>
                      {t.type === 'IN' ? '+' : '-'}{t.quantity}
                    </p>
                    <p className="text-[10px] text-zinc-400 font-bold uppercase tracking-widest">{t.type === 'IN' ? '入库' : '出库'}</p>
                  </div>
                </div>
              );
            })}
            {transactions.length === 0 && (
              <div className="text-center py-20">
                <div className="w-16 h-16 bg-zinc-50 rounded-2xl flex items-center justify-center mx-auto mb-4">
                  <Package className="text-zinc-200 w-8 h-8" />
                </div>
                <p className="text-zinc-400 font-medium">暂无最近活动</p>
              </div>
            )}
          </div>
        </div>

        <div className="col-span-2 bg-white rounded-4xl border border-zinc-100 shadow-[0_8px_30px_rgb(0,0,0,0.02)] p-10">
          <div className="flex items-center justify-between mb-8">
            <h3 className="text-xl font-bold text-zinc-900">低库存预警</h3>
            <div className="px-2 py-1 bg-orange-100 text-orange-600 text-[10px] font-bold rounded-md uppercase tracking-widest">急需补货</div>
          </div>
          <div className="space-y-3">
            {skus.filter(s => s.currentStock < 10).slice(0, 6).map((s, i) => (
              <div key={i} className="flex items-center justify-between p-4 rounded-2xl bg-orange-50/30 border border-orange-100/50 hover:bg-orange-50 transition-colors">
                <div className="flex items-center gap-4">
                  <div className="w-10 h-10 rounded-xl bg-orange-100 text-orange-600 flex items-center justify-center shadow-sm">
                    <AlertCircle className="w-5 h-5" />
                  </div>
                  <div>
                    <p className="font-bold text-sm text-zinc-900">{s.name}</p>
                    <p className="text-[10px] text-orange-600/60 font-medium uppercase tracking-wider">{s.skuCode} • {s.size}</p>
                  </div>
                </div>
                <div className="text-right">
                  <p className="font-bold text-xl text-orange-600">{s.currentStock}</p>
                  <p className="text-[10px] uppercase font-bold text-orange-400 tracking-widest">剩余</p>
                </div>
              </div>
            ))}
            {skus.filter(s => s.currentStock < 10).length === 0 && (
              <div className="text-center py-20">
                <div className="w-16 h-16 bg-emerald-50 rounded-2xl flex items-center justify-center mx-auto mb-4">
                  <CheckCircle2 className="text-emerald-200 w-8 h-8" />
                </div>
                <p className="text-zinc-400 font-medium">所有商品库存充足</p>
              </div>
            )}
          </div>
        </div>
      </div>
    </motion.div>
  );
}

function InventoryView({ skus, searchQuery, setSearchQuery, filters, setFilters, key }: { 
  skus: SKU[], 
  searchQuery: string, 
  setSearchQuery: (q: string) => void,
  filters: any,
  setFilters: (f: any) => void,
  key?: string
}) {
  const filteredSkus = useMemo(() => {
    const categoryMap: Record<string, string> = {
      '男款': 'Men',
      '女款': 'Women',
      '中性': 'Unisex'
    };

    return skus.filter(sku => {
      const matchesSearch = sku.name.toLowerCase().includes(searchQuery.toLowerCase()) || 
                           sku.skuCode.toLowerCase().includes(searchQuery.toLowerCase());
      const targetCategory = categoryMap[filters.category] || filters.category;
      const matchesCategory = filters.category === '全部' || sku.category === targetCategory;
      const matchesColor = filters.color === '全部' || sku.color === filters.color;
      const matchesSize = filters.size === '全部' || sku.size === filters.size;
      
      return matchesSearch && matchesCategory && matchesColor && matchesSize;
    });
  }, [skus, searchQuery, filters]);

  const uniqueColors = ['全部', ...Array.from(new Set(skus.map(s => s.color)))];
  const uniqueSizes = ['全部', ...Array.from(new Set(skus.map(s => s.size)))];

  return (
    <motion.div 
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -20 }}
      className="space-y-8"
    >
      <header className="flex items-end justify-between">
        <div>
          <h2 className="text-4xl font-bold tracking-tight text-zinc-900">库存查询</h2>
          <p className="text-zinc-500 mt-2 text-lg">全面管理并搜索您的 SKU 目录</p>
        </div>
        <div className="flex gap-4">
          <div className="relative w-96 group">
            <Search className="absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 text-zinc-400 group-focus-within:text-black transition-colors" />
            <input 
              type="text" 
              placeholder="搜索名称、SKU 编号或描述..." 
              className="w-full pl-12 pr-4 py-4 bg-white border border-zinc-200 rounded-2xl focus:outline-none focus:ring-4 focus:ring-black/5 focus:border-black transition-all shadow-sm text-sm"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
            />
          </div>
        </div>
      </header>

      <div className="flex items-center justify-between bg-white p-4 rounded-3xl border border-zinc-100 shadow-sm">
        <div className="flex items-center gap-6">
          <div className="flex items-center gap-2 text-zinc-400 px-2 border-r border-zinc-100 pr-6">
            <Filter className="w-4 h-4" />
            <span className="text-[10px] font-bold uppercase tracking-[0.2em]">筛选</span>
          </div>
          <div className="flex gap-3">
            <FilterSelect 
              label="类别"
              value={filters.category} 
              onChange={(v) => setFilters({...filters, category: v})} 
              options={['全部', '男款', '女款', '中性']} 
            />
            <FilterSelect 
              label="颜色"
              value={filters.color} 
              onChange={(v) => setFilters({...filters, color: v})} 
              options={uniqueColors} 
            />
            <FilterSelect 
              label="尺码"
              value={filters.size} 
              onChange={(v) => setFilters({...filters, size: v})} 
              options={uniqueSizes} 
            />
          </div>
        </div>
        <div className="text-xs font-bold text-zinc-400 uppercase tracking-widest px-4">
          找到 {filteredSkus.length} 个项目
        </div>
      </div>

      <div className="bg-white rounded-4xl border border-zinc-100 shadow-[0_8px_30px_rgb(0,0,0,0.02)] overflow-hidden">
        <table className="w-full text-left border-collapse">
          <thead>
            <tr className="bg-zinc-50/50 border-b border-zinc-100">
              <th className="px-10 py-6 text-[10px] font-bold text-zinc-400 uppercase tracking-[0.2em]">SKU 详情</th>
              <th className="px-10 py-6 text-[10px] font-bold text-zinc-400 uppercase tracking-[0.2em]">类别</th>
              <th className="px-10 py-6 text-[10px] font-bold text-zinc-400 uppercase tracking-[0.2em]">颜色 / 尺码</th>
              <th className="px-10 py-6 text-[10px] font-bold text-zinc-400 uppercase tracking-[0.2em]">价格</th>
              <th className="px-10 py-6 text-[10px] font-bold text-zinc-400 uppercase tracking-[0.2em]">库存状态</th>
              <th className="px-10 py-6 text-[10px] font-bold text-zinc-400 uppercase tracking-[0.2em] text-right">最后更新</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-zinc-50">
            {filteredSkus.map((sku) => (
              <tr key={sku.id} className="hover:bg-zinc-50/30 transition-colors group">
                <td className="px-10 py-8">
                  <p className="font-bold text-zinc-900 group-hover:text-black transition-colors">{sku.name}</p>
                  <p className="text-[10px] text-zinc-400 font-mono mt-1.5 uppercase tracking-wider bg-zinc-100 inline-block px-2 py-0.5 rounded-md">{sku.skuCode}</p>
                </td>
                <td className="px-10 py-8">
                  <span className="px-3 py-1.5 bg-zinc-100 rounded-lg text-[10px] font-bold uppercase tracking-wider text-zinc-500">
                    {sku.category === 'Men' ? '男款' : sku.category === 'Women' ? '女款' : sku.category === 'Unisex' ? '中性' : sku.category}
                  </span>
                </td>
                <td className="px-10 py-8">
                  <div className="flex items-center gap-3">
                    <div className="w-4 h-4 rounded-full border-2 border-white shadow-sm ring-1 ring-zinc-200" style={{ backgroundColor: sku.color.toLowerCase() }} />
                    <span className="text-sm font-semibold text-zinc-600">{sku.color} <span className="text-zinc-300 mx-1">/</span> {sku.size}</span>
                  </div>
                </td>
                <td className="px-10 py-8">
                  <p className="font-bold text-zinc-900 text-lg">¥{sku.price.toLocaleString(undefined, { minimumFractionDigits: 2 })}</p>
                </td>
                <td className="px-10 py-8">
                  <div className="flex items-center gap-4">
                    <div className={cn(
                      "w-2.5 h-2.5 rounded-full",
                      sku.currentStock < 10 ? "bg-orange-500 shadow-[0_0_12px_rgba(249,115,22,0.4)] animate-pulse" : "bg-emerald-500 shadow-[0_0_12px_rgba(16,185,129,0.3)]"
                    )} />
                    <div>
                      <span className={cn("font-bold text-xl tracking-tight", sku.currentStock < 10 ? "text-orange-600" : "text-zinc-900")}>
                        {sku.currentStock}
                      </span>
                      <p className="text-[10px] font-bold text-zinc-400 uppercase tracking-widest mt-0.5">可用件数</p>
                    </div>
                  </div>
                </td>
                <td className="px-10 py-8 text-right">
                  <p className="text-xs font-bold text-zinc-400 uppercase tracking-wider">{new Date(sku.updatedAt).toLocaleDateString()}</p>
                  <p className="text-[10px] text-zinc-300 mt-1">{new Date(sku.updatedAt).toLocaleTimeString()}</p>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        {filteredSkus.length === 0 && (
          <div className="p-32 text-center">
            <div className="w-20 h-20 bg-zinc-50 rounded-3xl flex items-center justify-center mx-auto mb-6">
              <Search className="text-zinc-200 w-10 h-10" />
            </div>
            <h4 className="text-xl font-bold text-zinc-900 mb-2">未找到匹配结果</h4>
            <p className="text-zinc-400">尝试调整您的搜索词或筛选条件</p>
          </div>
        )}
      </div>
    </motion.div>
  );
}

function FilterSelect({ value, onChange, options, label }: { value: string, onChange: (v: string) => void, options: string[], label: string }) {
  return (
    <div className="flex flex-col gap-1">
      <span className="text-[9px] font-bold text-zinc-400 uppercase tracking-widest ml-1">{label}</span>
      <select 
        value={value} 
        onChange={(e) => onChange(e.target.value)}
        className="px-4 py-2 bg-zinc-50 border border-zinc-200 rounded-xl text-xs font-bold focus:outline-none focus:ring-4 focus:ring-black/5 transition-all appearance-none cursor-pointer hover:bg-zinc-100"
      >
        {options.map(opt => <option key={opt} value={opt}>{opt}</option>)}
      </select>
    </div>
  );
}

function InboundView({ skus, user, key }: { skus: SKU[], user: User, key?: string }) {
  const [loading, setLoading] = useState(false);
  const [success, setSuccess] = useState(false);
  const [formData, setFormData] = useState<{
    skuCode: string;
    name: string;
    color: string;
    category: 'Men' | 'Women' | 'Unisex';
    size: string;
    price: string;
    quantity: string;
  }>({
    skuCode: '',
    name: '',
    color: '',
    category: 'Unisex',
    size: '',
    price: '',
    quantity: ''
  });

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    try {
      const existingSku = skus.find(s => s.skuCode === formData.skuCode);
      const now = new Date().toISOString();

      if (existingSku) {
        const skuRef = doc(db, 'skus', existingSku.id!);
        await updateDoc(skuRef, {
          currentStock: existingSku.currentStock + Number(formData.quantity),
          updatedAt: now
        });
        
        await addDoc(collection(db, 'transactions'), {
          skuId: existingSku.id,
          type: 'IN',
          quantity: Number(formData.quantity),
          timestamp: now,
          userId: user.uid
        });
      } else {
        const skuDoc = await addDoc(collection(db, 'skus'), {
          skuCode: formData.skuCode,
          name: formData.name,
          color: formData.color,
          category: formData.category,
          size: formData.size,
          price: Number(formData.price),
          currentStock: Number(formData.quantity),
          updatedAt: now
        });

        await addDoc(collection(db, 'transactions'), {
          skuId: skuDoc.id,
          type: 'IN',
          quantity: Number(formData.quantity),
          timestamp: now,
          userId: user.uid
        });
      }

      setSuccess(true);
      setFormData({ skuCode: '', name: '', color: '', category: 'Unisex', size: '', price: '', quantity: '' });
      setTimeout(() => setSuccess(false), 3000);
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, 'skus/transactions');
    } finally {
      setLoading(false);
    }
  };

  return (
    <motion.div 
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -20 }}
      className="max-w-3xl mx-auto"
    >
      <header className="mb-12 text-center">
        <h2 className="text-4xl font-bold tracking-tight text-zinc-900">入库登记</h2>
        <p className="text-zinc-500 mt-3 text-lg">录入新到货商品或创建新 SKU 项目</p>
      </header>

      <form onSubmit={handleSubmit} className="bg-white p-12 rounded-4xl border border-zinc-100 shadow-[0_20px_50px_rgba(0,0,0,0.04)] space-y-10">
        <div className="grid grid-cols-2 gap-8">
          <div className="col-span-2">
            <Input 
              label="SKU 编号" 
              placeholder="例如 TS-BLK-L" 
              required 
              value={formData.skuCode}
              onChange={(e) => {
                const code = e.target.value;
                setFormData({ ...formData, skuCode: code });
                const existing = skus.find(s => s.skuCode === code);
                if (existing) {
                  setFormData(prev => ({
                    ...prev,
                    skuCode: code,
                    name: existing.name,
                    color: existing.color,
                    category: existing.category,
                    size: existing.size,
                    price: String(existing.price)
                  }));
                }
              }}
            />
          </div>
          <Input 
            label="产品名称" 
            placeholder="例如 经典 T 恤" 
            required 
            value={formData.name}
            onChange={(e) => setFormData({ ...formData, name: e.target.value })}
          />
          <Input 
            label="颜色" 
            placeholder="例如 黑色" 
            required 
            value={formData.color}
            onChange={(e) => setFormData({ ...formData, color: e.target.value })}
          />
          <Select 
            label="类别" 
            value={formData.category}
            onChange={(e) => setFormData({ ...formData, category: e.target.value as any })}
            options={[
              { value: 'Men', label: '男款' },
              { value: 'Women', label: '女款' },
              { value: 'Unisex', label: '中性' }
            ]} 
          />
          <Input 
            label="尺码" 
            placeholder="例如 XL" 
            required 
            value={formData.size}
            onChange={(e) => setFormData({ ...formData, size: e.target.value })}
          />
          <Input 
            label="单价 (¥)" 
            type="number" 
            step="0.01" 
            required 
            value={formData.price}
            onChange={(e) => setFormData({ ...formData, price: e.target.value })}
          />
          <Input 
            label="入库数量" 
            type="number" 
            placeholder="0" 
            required 
            value={formData.quantity}
            onChange={(e) => setFormData({ ...formData, quantity: e.target.value })}
          />
        </div>

        <div className="pt-4">
          <Button type="submit" className="w-full py-5 rounded-2xl text-lg bg-black hover:bg-zinc-800 shadow-xl shadow-black/10 transition-all hover:-translate-y-0.5" isLoading={loading}>
            {success ? <CheckCircle2 className="w-6 h-6" /> : '确认入库登记'}
          </Button>
          {success && (
            <motion.p 
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              className="text-center text-emerald-600 font-bold mt-4"
            >
              库存更新成功！
            </motion.p>
          )}
        </div>
      </form>
    </motion.div>
  );
}

function OutboundView({ skus, user, key }: { skus: SKU[], user: User, key?: string }) {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState(false);
  const [formData, setFormData] = useState({
    skuCode: '',
    quantity: ''
  });

  const selectedSku = useMemo(() => skus.find(s => s.skuCode === formData.skuCode), [skus, formData.skuCode]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    
    if (!selectedSku) {
      setError('未找到该 SKU');
      return;
    }

    const qty = Number(formData.quantity);
    if (qty > selectedSku.currentStock) {
      setError(`库存不足。仅剩 ${selectedSku.currentStock} 件。`);
      return;
    }

    setLoading(true);
    try {
      const now = new Date().toISOString();
      const skuRef = doc(db, 'skus', selectedSku.id!);
      
      await runTransaction(db, async (transaction) => {
        const skuDoc = await transaction.get(skuRef);
        if (!skuDoc.exists()) throw new Error("SKU 不存在！");
        
        const newStock = skuDoc.data().currentStock - qty;
        if (newStock < 0) throw new Error("库存不足！");

        transaction.update(skuRef, { 
          currentStock: newStock,
          updatedAt: now
        });

        const transRef = doc(collection(db, 'transactions'));
        transaction.set(transRef, {
          skuId: selectedSku.id,
          type: 'OUT',
          quantity: qty,
          timestamp: now,
          userId: user.uid
        });
      });

      setSuccess(true);
      setFormData({ skuCode: '', quantity: '' });
      setTimeout(() => setSuccess(false), 3000);
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, 'skus/transactions');
    } finally {
      setLoading(false);
    }
  };

  return (
    <motion.div 
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -20 }}
      className="max-w-3xl mx-auto"
    >
      <header className="mb-12 text-center">
        <h2 className="text-4xl font-bold tracking-tight text-zinc-900">出库登记</h2>
        <p className="text-zinc-500 mt-3 text-lg">减少销售、损耗或调拨的库存水平</p>
      </header>

      <form onSubmit={handleSubmit} className="bg-white p-12 rounded-4xl border border-zinc-100 shadow-[0_20px_50px_rgba(0,0,0,0.04)] space-y-10">
        <div className="space-y-8">
          <Input 
            label="SKU 编号" 
            placeholder="输入 SKU 编号以查询..." 
            required 
            value={formData.skuCode}
            onChange={(e) => setFormData({ ...formData, skuCode: e.target.value })}
            error={error}
          />

          <AnimatePresence>
            {selectedSku && (
              <motion.div 
                initial={{ opacity: 0, height: 0, y: -10 }}
                animate={{ opacity: 1, height: 'auto', y: 0 }}
                exit={{ opacity: 0, height: 0, y: -10 }}
                className="p-8 bg-zinc-50 rounded-3xl border border-zinc-100 flex items-center justify-between shadow-inner"
              >
                <div>
                  <p className="text-[10px] font-bold text-zinc-400 uppercase tracking-[0.2em] mb-2">当前项目详情</p>
                  <p className="font-bold text-xl text-zinc-900">{selectedSku.name}</p>
                  <p className="text-sm font-medium text-zinc-500 mt-1">{selectedSku.color} • {selectedSku.size} • ¥{selectedSku.price.toLocaleString()}</p>
                </div>
                <div className="text-right">
                  <p className="text-[10px] font-bold text-zinc-400 uppercase tracking-[0.2em] mb-2">当前可用库存</p>
                  <p className={cn("text-3xl font-bold tracking-tight", selectedSku.currentStock < 10 ? "text-orange-600" : "text-emerald-600")}>
                    {selectedSku.currentStock}
                  </p>
                </div>
              </motion.div>
            )}
          </AnimatePresence>

          <Input 
            label="出库数量" 
            type="number" 
            placeholder="0" 
            required 
            value={formData.quantity}
            onChange={(e) => setFormData({ ...formData, quantity: e.target.value })}
          />
        </div>

        <div className="pt-4">
          <Button type="submit" variant="danger" className="w-full py-5 rounded-2xl text-lg bg-red-600 hover:bg-red-700 shadow-xl shadow-red-100 transition-all hover:-translate-y-0.5" isLoading={loading}>
            {success ? <CheckCircle2 className="w-6 h-6" /> : '确认出库登记'}
          </Button>
          {success && (
            <motion.p 
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              className="text-center text-emerald-600 font-bold mt-4"
            >
              库存减少成功！
            </motion.p>
          )}
        </div>
      </form>
    </motion.div>
  );
}
