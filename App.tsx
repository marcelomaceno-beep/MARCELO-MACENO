
import React, { useState, useMemo, useEffect } from 'react';
import { PaymentStatus, ServiceRecord, SummaryStats, Contractor, ServiceTemplate, User } from './types';
import { PlusIcon, FilterIcon, ChartIcon, TrashIcon, CameraIcon, FilePdfIcon, SettingsIcon } from './components/Icons';
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Cell } from 'recharts';
import { jsPDF } from 'jspdf';
import 'jspdf-autotable';

// Cores Oficiais
const LOGO_LIME = "#8DC63F";   
const LOGO_EMERALD = "#00A859"; 
const LOGO_FOREST = "#006837";  

const DEFAULT_TEMPLATES: ServiceTemplate[] = [
  { name: "Adesivo Vinil Brilho", defaultPrice: 20 },
  { name: "Lona 440g Fosca", defaultPrice: 15 },
  { name: "Adesivo Perfurado", defaultPrice: 28 },
  { name: "Placa PVC 2mm", defaultPrice: 45 },
  { name: "Letra Caixa (m²)", defaultPrice: 150 },
  { name: "ACM Revestimento", defaultPrice: 180 }
];

const INITIAL_USERS: User[] = [
  { id: 'u1', name: 'Admin', password: '7mi' }
];

const App: React.FC = () => {
  const [isLoggedIn, setIsLoggedIn] = useState(false);
  const [isRegistering, setIsRegistering] = useState(false);
  const [currentUser, setCurrentUser] = useState<User | null>(null);
  const [loginData, setLoginData] = useState({ name: '', password: '' });

  const [activeTab, setActiveTab] = useState<'services' | 'contractors' | 'users' | 'reports' | 'settings'>('services');
  
  const [records, setRecords] = useState<ServiceRecord[]>(() => {
    const saved = localStorage.getItem('7mi_records_v11');
    return saved ? JSON.parse(saved) : [];
  });
  const [contractors, setContractors] = useState<Contractor[]>(() => {
    const saved = localStorage.getItem('7mi_contractors_v11');
    return saved ? JSON.parse(saved) : [];
  });
  const [serviceTemplates, setServiceTemplates] = useState<ServiceTemplate[]>(() => {
    const saved = localStorage.getItem('7mi_templates_v11');
    return saved ? JSON.parse(saved) : DEFAULT_TEMPLATES;
  });
  const [users, setUsers] = useState<User[]>(() => {
    const saved = localStorage.getItem('7mi_users_v11');
    return saved ? JSON.parse(saved) : INITIAL_USERS;
  });

  const [showModal, setShowModal] = useState(false);
  const [showContractorModal, setShowContractorModal] = useState(false);
  const [showPriceModal, setShowPriceModal] = useState<string | null>(null);
  
  const [filterStartDate, setFilterStartDate] = useState<string>(() => {
    const date = new Date();
    date.setDate(1);
    return date.toISOString().split('T')[0];
  });
  const [filterEndDate, setFilterEndDate] = useState<string>(new Date().toISOString().split('T')[0]);
  const [filterStatus, setFilterStatus] = useState<string>('all');
  const [reportContractorId, setReportContractorId] = useState<string>('all');
  
  const [formData, setFormData] = useState<Partial<ServiceRecord>>({
    contractorId: '', serviceType: '', date: new Date().toISOString().split('T')[0],
    width: 0, height: 0, area: 0, quantity: 0, unitValue: 0, status: PaymentStatus.PENDING, notes: '', photos: []
  });

  useEffect(() => { localStorage.setItem('7mi_records_v11', JSON.stringify(records)); }, [records]);
  useEffect(() => { localStorage.setItem('7mi_contractors_v11', JSON.stringify(contractors)); }, [contractors]);
  useEffect(() => { localStorage.setItem('7mi_templates_v11', JSON.stringify(serviceTemplates)); }, [serviceTemplates]);
  useEffect(() => { localStorage.setItem('7mi_users_v11', JSON.stringify(users)); }, [users]);

  const handleLogin = (e: React.FormEvent) => {
    e.preventDefault();
    const user = users.find(u => u.name.toLowerCase() === loginData.name.toLowerCase() && u.password === loginData.password);
    if (user) {
      setCurrentUser(user);
      setIsLoggedIn(true);
    } else {
      alert("Credenciais inválidas.");
    }
  };

  const handleRegister = (e: React.FormEvent) => {
    e.preventDefault();
    if (!loginData.name || !loginData.password) return;
    if (users.some(u => u.name.toLowerCase() === loginData.name.toLowerCase())) {
      alert("Este nome de usuário já está em uso.");
      return;
    }
    const newUser: User = { id: Date.now().toString(), name: loginData.name, password: loginData.password };
    setUsers(prev => [...prev, newUser]);
    alert("Usuário cadastrado com sucesso!");
    setIsRegistering(false);
  };

  const handleLogout = () => {
    setIsLoggedIn(false);
    setCurrentUser(null);
    setLoginData({ name: '', password: '' });
  };

  useEffect(() => {
    if (formData.contractorId && formData.serviceType) {
      const contractor = contractors.find(c => c.id === formData.contractorId);
      const template = serviceTemplates.find(t => t.name === formData.serviceType);
      let price = template?.defaultPrice || 0;
      if (contractor?.servicePrices?.[formData.serviceType]) {
        price = contractor.servicePrices[formData.serviceType];
      }
      setFormData(prev => ({
        ...prev,
        unitValue: price,
        totalValue: (prev.width || 0) * (prev.height || 0) * price * (prev.quantity || 0)
      }));
    }
  }, [formData.contractorId, formData.serviceType, contractors, serviceTemplates]);

  const filteredRecords = useMemo(() => {
    return records.filter(r => {
      const matchStart = filterStartDate ? r.date >= filterStartDate : true;
      const matchEnd = filterEndDate ? r.date <= filterEndDate : true;
      const matchStatus = filterStatus === 'all' ? true : r.status === filterStatus;
      return matchStart && matchEnd && matchStatus;
    });
  }, [records, filterStartDate, filterEndDate, filterStatus]);

  const reportData = useMemo(() => {
    const filtered = records.filter(r => {
      const matchStart = filterStartDate ? r.date >= filterStartDate : true;
      const matchEnd = filterEndDate ? r.date <= filterEndDate : true;
      const matchContractor = reportContractorId === 'all' ? true : r.contractorId === reportContractorId;
      return matchStart && matchEnd && matchContractor;
    });
    
    const stats = filtered.reduce((acc, curr) => ({
      totalSpent: acc.totalSpent + curr.totalValue,
      pendingAmount: acc.pendingAmount + (curr.status !== PaymentStatus.PAID ? curr.totalValue : 0),
      paidAmount: acc.paidAmount + (curr.status === PaymentStatus.PAID ? curr.totalValue : 0),
      count: acc.count + 1
    }), { totalSpent: 0, pendingAmount: 0, paidAmount: 0, count: 0 });

    return { filtered, stats };
  }, [records, filterStartDate, filterEndDate, reportContractorId]);

  const stats: SummaryStats = useMemo(() => {
    return filteredRecords.reduce((acc, curr) => ({
      totalSpent: acc.totalSpent + curr.totalValue,
      pendingAmount: acc.pendingAmount + (curr.status !== PaymentStatus.PAID ? curr.totalValue : 0),
      paidAmount: acc.paidAmount + (curr.status === PaymentStatus.PAID ? curr.totalValue : 0),
      count: acc.count + 1
    }), { totalSpent: 0, pendingAmount: 0, paidAmount: 0, count: 0 });
  }, [filteredRecords]);

  const chartData = useMemo(() => {
    const months: Record<string, number> = {};
    records.slice(-6).forEach(r => {
      const month = r.date.substring(0, 7);
      months[month] = (months[month] || 0) + r.totalValue;
    });
    return Object.entries(months).sort(([a], [b]) => a.localeCompare(b)).map(([name, value]) => ({ name, value }));
  }, [records]);

  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) => {
    const { name, value } = e.target;
    setFormData(prev => {
      const nextData = { ...prev, [name]: value };
      if (['width', 'height', 'unitValue', 'quantity'].includes(name)) {
        const width = name === 'width' ? parseFloat(value) || 0 : (prev.width || 0);
        const height = name === 'height' ? parseFloat(value) || 0 : (prev.height || 0);
        const quantity = name === 'quantity' ? parseFloat(value) || 0 : (prev.quantity || 0);
        const unitValue = name === 'unitValue' ? parseFloat(value) || 0 : (prev.unitValue || 0);
        const area = width * height;
        return { ...nextData, area, quantity, totalValue: area * unitValue * quantity };
      }
      return nextData;
    });
  };

  const handleSubmitRecord = (e: React.FormEvent) => {
    e.preventDefault();
    if (!formData.date) { alert("Data do serviço é obrigatória."); return; }
    if (!formData.contractorId) { alert("Selecione um parceiro."); return; }
    if (!formData.serviceType) { alert("Selecione um material."); return; }
    if (!formData.width || formData.width <= 0) { alert("Largura inválida."); return; }
    if (!formData.height || formData.height <= 0) { alert("Altura inválida."); return; }
    if (!formData.quantity || formData.quantity <= 0) { alert("Quantidade inválida."); return; }
    
    if (!currentUser) return;
    
    const contractor = contractors.find(c => c.id === formData.contractorId);
    const newRecord: ServiceRecord = {
      ...formData as ServiceRecord,
      id: Date.now().toString(),
      userId: currentUser.id,
      userName: currentUser.name,
      contractorName: contractor?.name || 'Não identificado',
      totalValue: (formData.area || 0) * (formData.unitValue || 0) * (formData.quantity || 0)
    };
    
    setRecords(prev => [newRecord, ...prev]);
    setShowModal(false);
    setFormData({ 
      contractorId: '', serviceType: '', date: new Date().toISOString().split('T')[0], 
      notes: '', width: 0, height: 0, area: 0, quantity: 0 
    });
  };

  const formatCurrency = (val: number) => new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(val);

  const formatDateBR = (isoDate: string) => {
    if (!isoDate) return '';
    const [year, month, day] = isoDate.split('-');
    return `${day}/${month}/${year}`;
  };

  const generatePDFReport = () => {
    try {
      const doc = new jsPDF();
      const pageWidth = doc.internal.pageSize.getWidth();
      const contractorName = reportContractorId === 'all' ? 'FECHAMENTO GERAL' : contractors.find(c => c.id === reportContractorId)?.name || 'PARCEIRO';
      
      doc.setFillColor(0, 104, 55); 
      doc.rect(0, 0, pageWidth, 40, 'F');
      
      doc.setTextColor(255, 255, 255);
      doc.setFontSize(22);
      doc.setFont('helvetica', 'bold');
      doc.text('7mi COMUNICAÇÃO VISUAL', 15, 20);
      
      doc.setFontSize(10);
      doc.setFont('helvetica', 'normal');
      doc.text(`RELATÓRIO: ${contractorName}`, 15, 30);
      doc.text(`PERÍODO: ${formatDateBR(filterStartDate)} - ${formatDateBR(filterEndDate)}`, pageWidth - 15, 30, { align: 'right' });

      let yPos = 55;
      doc.setTextColor(0, 0, 0);
      doc.setFontSize(14);
      doc.text('Resumo Financeiro', 15, yPos);
      
      doc.setFontSize(10);
      yPos += 10;
      doc.text(`Produção: ${formatCurrency(reportData.stats.totalSpent)}`, 15, yPos);
      doc.text(`Pago: ${formatCurrency(reportData.stats.paidAmount)}`, 75, yPos);
      doc.setTextColor(220, 0, 0);
      doc.text(`Pendente: ${formatCurrency(reportData.stats.pendingAmount)}`, 135, yPos);
      doc.setTextColor(0, 0, 0);

      const tableData = reportData.filtered.map(r => [
        formatDateBR(r.date),
        r.contractorName,
        r.serviceType,
        `${r.width}x${r.height}`,
        `${r.area.toFixed(2)}m²`,
        r.quantity,
        formatCurrency(r.totalValue),
        r.status
      ]);

      (doc as any).autoTable({
        startY: yPos + 10,
        head: [['Data', 'Parceiro', 'Material', 'Medida', 'm²', 'Qtd', 'Total', 'Status']],
        body: tableData,
        headStyles: { fillColor: [0, 104, 55], textColor: [255, 255, 255] },
        styles: { fontSize: 8 },
        margin: { top: 40 }
      });

      doc.save(`7mi-relatorio-${contractorName.replace(/\s/g, '-')}.pdf`);
    } catch (error) {
      console.error(error);
      alert('Erro ao gerar PDF.');
    }
  };

  if (!isLoggedIn) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center bg-[#F7FEE7] p-6">
        <div className="w-full max-w-md bg-white rounded-[3.5rem] shadow-2xl p-12 space-y-10 border border-emerald-50">
          <div className="text-center space-y-4">
             <div className="py-8">
                <h1 className="text-3xl font-black text-slate-900 tracking-tighter uppercase">Acesso 7mi</h1>
                <p className="text-[10px] font-black text-emerald-400 uppercase tracking-widest mt-1">Gestão de Produção Pro</p>
             </div>
          </div>
          <form onSubmit={isRegistering ? handleRegister : handleLogin} className="space-y-6">
             <div className="space-y-4">
               <input required type="text" placeholder="Usuário" value={loginData.name} onChange={e => setLoginData({...loginData, name: e.target.value})} className="w-full border-2 border-emerald-50 rounded-2xl p-4 font-black outline-none focus:border-[#009543] bg-emerald-50/20" />
               <input required type="password" placeholder="Senha" value={loginData.password} onChange={e => setLoginData({...loginData, password: e.target.value})} className="w-full border-2 border-emerald-50 rounded-2xl p-4 font-black outline-none focus:border-[#009543] bg-emerald-50/20" />
             </div>
             <button type="submit" className="w-full bg-[#006231] text-white py-5 rounded-2xl font-black uppercase tracking-widest text-xs shadow-xl transition-all active:scale-95">
               {isRegistering ? 'Cadastrar Equipe' : 'Acessar Produção'}
             </button>
          </form>
          <div className="text-center">
            <button onClick={() => setIsRegistering(!isRegistering)} className="text-[10px] font-black uppercase text-emerald-600 tracking-widest">
              {isRegistering ? 'Voltar para Login' : 'Novo Integrante'}
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen flex flex-col bg-[#F7FEE7] text-slate-900">
      <header className="bg-[#006231] border-b border-emerald-900 sticky top-0 z-40 shadow-xl">
        <div className="max-w-7xl mx-auto px-6 py-4 flex flex-col md:flex-row justify-between items-center gap-4">
          <div className="flex items-center gap-4 cursor-pointer" onClick={() => setActiveTab('services')}>
            <div>
              <h1 className="text-lg font-black text-white leading-tight uppercase tracking-tight">7mi VISUAL</h1>
              <p className="text-[10px] text-lime-400 font-bold uppercase tracking-widest">Olá, {currentUser?.name} • <button onClick={handleLogout} className="underline">Sair</button></p>
            </div>
          </div>
          
          <nav className="flex bg-[#004D26] p-1 rounded-2xl border border-emerald-800/50">
            {[
              { id: 'services', label: 'Produção' },
              { id: 'contractors', label: 'Parceiros' },
              { id: 'reports', label: 'Relatórios' },
              { id: 'settings', label: 'Tabela' }
            ].map((tab) => (
              <button 
                key={tab.id} 
                onClick={() => setActiveTab(tab.id as any)} 
                className={`px-4 py-2 rounded-xl text-[10px] font-black uppercase tracking-wider transition-all ${activeTab === tab.id ? 'bg-[#8DC63F] text-[#006231]' : 'text-emerald-400 hover:text-white'}`}
              >
                {tab.label}
              </button>
            ))}
          </nav>

          <button 
            onClick={() => activeTab === 'contractors' ? setShowContractorModal(true) : setShowModal(true)} 
            className="bg-[#8DC63F] text-[#006231] px-6 py-2.5 rounded-2xl font-black text-[11px] uppercase tracking-widest shadow-xl transition-all active:scale-95 flex items-center gap-3 border border-lime-400/50"
          >
            <PlusIcon /> <span>Lançamento</span>
          </button>
        </div>
      </header>

      <main className="flex-1 max-w-7xl mx-auto px-6 py-8 w-full space-y-10">
        {activeTab === 'services' && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
            <div className="lg:col-span-8 space-y-8">
              <section className="grid grid-cols-1 sm:grid-cols-3 gap-6">
                {[
                  { label: 'Produção Total', value: stats.totalSpent, color: 'text-slate-900' },
                  { label: 'Custos Pendentes', value: stats.pendingAmount, color: 'text-emerald-600' },
                  { label: 'Pagamentos Realizados', value: stats.paidAmount, color: 'text-lime-600' }
                ].map((s, i) => (
                  <div key={i} className="p-8 rounded-[2.5rem] bg-white shadow-sm border border-emerald-100">
                    <p className="text-[10px] font-black text-emerald-400 uppercase tracking-widest">{s.label}</p>
                    <p className={`text-2xl font-black ${s.color} mt-2`}>{formatCurrency(s.value)}</p>
                  </div>
                ))}
              </section>

              <div className="bg-white rounded-[3rem] border border-emerald-100 shadow-sm overflow-hidden">
                <div className="px-8 py-5 border-b border-emerald-50 flex flex-col sm:flex-row justify-between items-center bg-emerald-50/10">
                  <h2 className="font-black text-emerald-900 text-xs uppercase tracking-[0.2em] flex items-center gap-3"><FilterIcon /> Histórico</h2>
                  <div className="flex flex-wrap gap-2">
                    <input type="date" value={filterStartDate} onChange={e => setFilterStartDate(e.target.value)} className="text-[10px] font-black border-2 border-emerald-100 rounded-xl px-3 py-1.5" />
                    <input type="date" value={filterEndDate} onChange={e => setFilterEndDate(e.target.value)} className="text-[10px] font-black border-2 border-emerald-100 rounded-xl px-3 py-1.5" />
                    <select value={filterStatus} onChange={e => setFilterStatus(e.target.value)} className="text-[10px] font-black border-2 border-emerald-100 rounded-xl px-3 py-1.5">
                      <option value="all">Status</option>
                      {Object.values(PaymentStatus).map(s => <option key={s} value={s}>{s}</option>)}
                    </select>
                  </div>
                </div>

                <div className="divide-y divide-emerald-50">
                  {filteredRecords.length === 0 ? (
                    <div className="p-24 text-center text-emerald-200 font-bold uppercase text-xs">Nenhum registro.</div>
                  ) : (
                    filteredRecords.map(record => (
                      <div key={record.id} className="p-8 hover:bg-emerald-50/20 transition-all">
                        <div className="flex flex-col md:flex-row justify-between items-start gap-6">
                          <div className="flex-1 space-y-3">
                            <div className="flex items-center gap-4 flex-wrap">
                              <span className="text-xl font-black text-slate-900">{record.contractorName}</span>
                              <span className={`text-[8px] px-2 py-0.5 rounded-full font-black uppercase ${record.status === PaymentStatus.PAID ? 'bg-[#009543] text-white' : 'bg-emerald-100 text-emerald-700'}`}>{record.status}</span>
                            </div>
                            <p className="text-sm text-slate-600 font-black uppercase tracking-wide">{record.serviceType} • {record.width}x{record.height}m</p>
                            <p className="text-[9px] font-bold text-emerald-400 uppercase tracking-widest">{formatDateBR(record.date)} • Por: {record.userName}</p>
                          </div>
                          <div className="flex flex-col items-end gap-3 min-w-[150px]">
                            <span className="text-3xl font-black text-slate-900 tracking-tighter">{formatCurrency(record.totalValue)}</span>
                            <div className="flex gap-2">
                                <select className="text-[9px] font-black uppercase border border-emerald-100 rounded-lg px-2 py-1 outline-none" value={record.status} onChange={(e) => setRecords(prev => prev.map(r => r.id === record.id ? { ...r, status: e.target.value as PaymentStatus } : r))}>
                                    {Object.values(PaymentStatus).map(s => <option key={s} value={s}>{s}</option>)}
                                </select>
                                <button onClick={() => { if(window.confirm('Excluir?')) setRecords(prev => prev.filter(r => r.id !== record.id))}} className="p-2 text-slate-200 hover:text-red-500 transition-colors"><TrashIcon /></button>
                            </div>
                          </div>
                        </div>
                      </div>
                    ))
                  )}
                </div>
              </div>
            </div>

            <div className="lg:col-span-4 space-y-8">
               <div className="bg-[#006231] p-10 rounded-[3rem] shadow-2xl text-white">
                 <h3 className="font-black text-lime-400 text-[10px] uppercase tracking-[0.3em] mb-10">Métricas Semestrais</h3>
                 <div className="h-64">
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart data={chartData}>
                        <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#004D26" />
                        <XAxis dataKey="name" fontSize={8} axisLine={false} tickLine={false} tick={{fill: '#8DC63F'}} />
                        <Tooltip contentStyle={{borderRadius: '20px', backgroundColor: '#004D26', border: 'none', color: '#fff'}} cursor={{fill: '#004D26', opacity: 0.4}} />
                        <Bar dataKey="value" radius={[10, 10, 0, 0]} barSize={20}>
                           {chartData.map((entry, index) => (
                              <Cell key={`cell-${index}`} fill={index === chartData.length - 1 ? '#8DC63F' : '#009543'} />
                           ))}
                        </Bar>
                      </BarChart>
                    </ResponsiveContainer>
                 </div>
               </div>
               <div className="bg-white p-12 rounded-[3rem] border border-emerald-100 shadow-sm flex flex-col items-center gap-6 text-center">
                  <div className="py-10">
                    <p className="font-black text-slate-900 uppercase tracking-tighter text-xl">7mi Visual Labs</p>
                    <p className="text-[10px] font-black text-emerald-400 uppercase tracking-widest mt-2">Tecnologia em Comunicação</p>
                  </div>
               </div>
            </div>
          </div>
        )}

        {activeTab === 'reports' && (
           <div className="max-w-xl mx-auto py-20 text-center space-y-12 bg-white p-16 rounded-[4rem] border border-emerald-50 shadow-2xl">
              <div className="space-y-4">
                <h2 className="text-3xl font-black uppercase text-slate-900 tracking-tighter">Fechamento PDF</h2>
                <p className="text-emerald-500 font-bold text-xs uppercase tracking-widest">Relatórios Técnicos de Produção</p>
              </div>

              <div className="space-y-6 bg-emerald-50/30 p-8 rounded-[2.5rem] border border-emerald-100 text-left">
                 <div className="space-y-2">
                    <label className="text-[9px] font-black uppercase text-emerald-600 ml-2">Parceiro</label>
                    <select value={reportContractorId} onChange={e => setReportContractorId(e.target.value)} className="w-full border-2 border-emerald-100 rounded-2xl p-4 font-black outline-none bg-white text-xs">
                       <option value="all">Relatório Geral (Todos)</option>
                       {contractors.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}
                    </select>
                 </div>
                 <div className="grid grid-cols-2 gap-4">
                    <input type="date" value={filterStartDate} onChange={e => setFilterStartDate(e.target.value)} className="w-full border-2 border-emerald-100 rounded-2xl p-4 font-black outline-none bg-white text-xs" />
                    <input type="date" value={filterEndDate} onChange={e => setFilterEndDate(e.target.value)} className="w-full border-2 border-emerald-100 rounded-2xl p-4 font-black outline-none bg-white text-xs" />
                 </div>
                 <button onClick={generatePDFReport} className="w-full bg-[#009543] text-white py-6 rounded-3xl font-black uppercase tracking-widest text-[11px] shadow-lg flex items-center justify-center gap-3">
                    <FilePdfIcon /> Gerar Relatório PDF
                 </button>
              </div>
           </div>
        )}

        {activeTab === 'contractors' && (
          <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
            {contractors.map(c => (
              <div key={c.id} className="bg-white p-10 rounded-[3rem] border border-emerald-50 shadow-sm flex flex-col justify-between min-h-[220px]">
                <div>
                  <h3 className="text-xl font-black text-slate-900 tracking-tight mb-1">{c.name}</h3>
                  <p className="text-[10px] font-black text-emerald-600 uppercase tracking-widest">{c.specialty || 'Serviços'}</p>
                </div>
                <div className="flex gap-2 justify-end">
                  <button onClick={() => setShowPriceModal(c.id)} className="p-2 text-emerald-200 hover:text-emerald-600"><SettingsIcon /></button>
                  <button onClick={() => {if(window.confirm('Remover?')) setContractors(prev => prev.filter(p => p.id !== c.id))}} className="p-2 text-emerald-200 hover:text-rose-500"><TrashIcon /></button>
                </div>
              </div>
            ))}
          </div>
        )}

        {activeTab === 'settings' && (
           <div className="max-w-2xl mx-auto bg-white p-12 rounded-[3.5rem] border border-emerald-100">
             <h2 className="text-2xl font-black text-slate-900 text-center uppercase mb-8">Tabela Padrão 7mi</h2>
             <div className="space-y-3">
               {serviceTemplates.map((t) => (
                 <div key={t.name} className="flex items-center gap-6 bg-[#F7FEE7]/50 p-5 rounded-[2rem] border border-emerald-50">
                   <div className="flex-1 font-black text-slate-900 text-sm uppercase">{t.name}</div>
                   <div className="w-32 text-right font-black text-[#009543]">{formatCurrency(t.defaultPrice)}/m²</div>
                 </div>
               ))}
             </div>
           </div>
        )}
      </main>

      {/* Modal Lançamento */}
      {showModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#004D26]/90 backdrop-blur-xl">
          <div className="bg-white w-full max-w-xl rounded-[3rem] shadow-2xl overflow-hidden animate-in zoom-in">
            <div className="px-10 py-8 border-b border-emerald-50 bg-[#F7FEE7]/50 flex justify-between items-center">
               <h2 className="font-black text-2xl uppercase tracking-tighter">Novo Lançamento 7mi</h2>
               <button onClick={() => setShowModal(false)} className="text-emerald-200 hover:text-slate-900 text-4xl">&times;</button>
            </div>
            <form onSubmit={handleSubmitRecord} className="p-10 space-y-6">
              <div className="space-y-4">
                <input required type="date" name="date" value={formData.date} onChange={handleInputChange} className="w-full border-2 border-emerald-100 rounded-2xl p-4 bg-emerald-50/20 font-black outline-none" />
                <select required name="contractorId" value={formData.contractorId} onChange={handleInputChange} className="w-full border-2 border-emerald-100 rounded-2xl p-5 bg-emerald-50/20 font-black outline-none">
                  <option value="">Selecione o Parceiro...</option>
                  {contractors.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}
                </select>
                <select required name="serviceType" value={formData.serviceType} onChange={handleInputChange} className="w-full border-2 border-emerald-100 rounded-2xl p-5 bg-emerald-50/20 font-black outline-none">
                  <option value="">Material...</option>
                  {serviceTemplates.map(t => <option key={t.name} value={t.name}>{t.name}</option>)}
                </select>
                <div className="grid grid-cols-3 gap-4 text-center">
                  <input required type="number" step="0.01" name="width" placeholder="Largura" value={formData.width || ''} onChange={handleInputChange} className="w-full border-2 border-emerald-100 rounded-2xl p-5 font-black outline-none"/>
                  <input required type="number" step="0.01" name="height" placeholder="Altura" value={formData.height || ''} onChange={handleInputChange} className="w-full border-2 border-emerald-100 rounded-2xl p-5 font-black outline-none"/>
                  <input required type="number" min="1" name="quantity" placeholder="Qtd" value={formData.quantity || ''} onChange={handleInputChange} className="w-full border-2 border-emerald-100 rounded-2xl p-5 font-black outline-none"/>
                </div>
              </div>
              <div className="bg-[#006231] p-10 rounded-[2.5rem] shadow-xl text-center text-white">
                <p className="text-lime-400 font-black text-[10px] uppercase mb-1">Custo Estimado</p>
                <p className="text-5xl font-black">{formatCurrency(formData.totalValue || 0)}</p>
              </div>
              <button type="submit" className="w-full bg-[#009543] hover:bg-[#006231] text-white font-black py-6 rounded-3xl uppercase tracking-widest shadow-lg">Salvar Registro</button>
            </form>
          </div>
        </div>
      )}

      {showContractorModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#004D26]/80 backdrop-blur-md">
           <div className="bg-white w-full max-sm rounded-[3rem] p-10 space-y-6 shadow-2xl">
              <h2 className="text-xl font-black text-center uppercase tracking-tighter">Novo Parceiro</h2>
              <form onSubmit={(e) => {
                e.preventDefault();
                const nameInput = (e.target as any).elements.name.value;
                if (!nameInput) return;
                setContractors(prev => [...prev, { id: Date.now().toString(), name: nameInput }]);
                setShowContractorModal(false);
              }} className="space-y-4">
                 <input required name="name" type="text" placeholder="Nome da Empresa" className="w-full border-2 border-emerald-50 rounded-2xl p-4 font-black outline-none bg-emerald-50/20" />
                 <button type="submit" className="w-full bg-[#009543] text-white py-4 rounded-2xl font-black uppercase tracking-widest text-xs">Cadastrar</button>
              </form>
           </div>
        </div>
      )}

      {showPriceModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#004D26]/80 backdrop-blur-md">
           <div className="bg-white w-full max-w-md rounded-[3rem] shadow-2xl overflow-hidden">
              <div className="px-10 py-8 bg-[#006231] text-white flex justify-between items-center font-black uppercase">Tabela Custom</div>
              <div className="p-10 space-y-4 max-h-[60vh] overflow-y-auto">
                 {serviceTemplates.map(type => (
                    <div key={type.name} className="flex items-center gap-4 bg-emerald-50/20 p-5 rounded-2xl border border-emerald-50">
                       <span className="flex-1 font-black text-xs uppercase">{type.name}</span>
                       <input type="number" step="0.01" value={contractors.find(c => c.id === showPriceModal)?.servicePrices?.[type.name] || ''} onChange={(e) => {
                            const value = parseFloat(e.target.value) || 0;
                            setContractors(prev => prev.map(c => c.id === showPriceModal ? { ...c, servicePrices: { ...(c.servicePrices || {}), [type.name]: value } } : c));
                          }} className="w-24 border-2 border-emerald-100 rounded-2xl py-2 px-4 text-right font-black" />
                    </div>
                 ))}
              </div>
              <div className="p-8"><button onClick={() => setShowPriceModal(null)} className="w-full bg-[#006231] text-white font-black py-4 rounded-2xl uppercase">Fechar</button></div>
           </div>
        </div>
      )}
    </div>
  );
};

export default App;
