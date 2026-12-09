'use client';

import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { 
  ShieldCheck, 
  Users, 
  UserPlus, 
  Trash2, 
  Search, 
  ArrowLeft, 
  Download, 
  Sparkles, 
  KeyRound, 
  Lock, 
  Zap, 
  Copy, 
  Check,
  ChevronLeft,
  ChevronRight,
  ChevronsLeft,
  ChevronsRight,
  Clock,
  Activity,
  LayoutDashboard,
  Webhook,
  Map,
  Settings,
  LogOut,
  Menu,
  X,
  ExternalLink,
  Layers,
  Moon,
  Mail,
  Eye,
  EyeOff,
  AlertCircle,
  CheckSquare,
  Square,
  CheckCircle2,
  RefreshCw,
  Plus,
  Edit3,
  Heart,
  MessageSquare,
  Compass,
  FileText,
  Calculator,
  Headphones,
  Smartphone,
  BookOpen,
  Star,
  ToggleLeft,
  ToggleRight
} from 'lucide-react';
import { useAuthStore } from '@/store/useAuthStore';
import { useJalurLangitStore } from '@/store/useJalurLangitStore';
import { UserTier, TIER_CONFIG, AuthUser } from '@/types/auth';
import { RoadmapFeatureItem, FeatureStatus, FeatureUserRequest, RoadmapMilestone, InspirationalQuoteItem, QuoteCategory } from '@/types';
import { DEFAULT_ROADMAP_MILESTONES, calculateMilestoneProgress } from '@/data/roadmapData';
import { 
  getRandomAIInnovation, 
  generateInnovationFromPrompt, 
  generateSmartHighlights, 
  GeneratedRoadmapIdea 
} from '@/utils/aiRoadmapGenerator';
import PackageSalesBarChart from '@/components/admin/PackageSalesBarChart';
import ActiveUsersCard, { ActivityFilterType } from '@/components/admin/ActiveUsersCard';

type CMSMenuId = 
  | 'overview' 
  | 'presence' 
  | 'buyers' 
  | 'webhook' 
  | 'add-buyer' 
  | 'roadmap' 
  | 'admin-auth'
  | 'settings'
  | 'quotes'
  | 'all';

function formatLastActive(isoString?: string, baseTime = 0): { label: string; status: 'online' | 'today' | 'offline' } {
  if (!isoString) return { label: 'Belum pernah login', status: 'offline' };
  const diff = (baseTime || 0) - new Date(isoString).getTime();
  if (diff < 0) return { label: 'Online Sekarang', status: 'online' };
  const minutes = Math.floor(diff / (60 * 1000));
  const hours = Math.floor(diff / (3600 * 1000));
  const days = Math.floor(diff / (24 * 3600 * 1000));

  if (minutes < 15) {
    return { label: 'Online Sekarang', status: 'online' };
  }
  if (minutes < 60) {
    return { label: `${minutes}m lalu`, status: 'today' };
  }
  if (hours < 24) {
    return { label: `${hours} jam lalu`, status: 'today' };
  }
  if (days === 1) {
    return { label: 'Kemarin', status: 'offline' };
  }
  return { label: `${days} hari lalu`, status: 'offline' };
}

export default function PanelAdminPage() {
  const router = useRouter();
  const { 
    whitelist, 
    addBuyerToWhitelist, 
    removeBuyerFromWhitelist, 
    resetWhitelistToOwnerOnly,
    updateBuyerTier, 
    loginAsAdmin,
    syncWithServerBuyers
  } = useAuthStore();

  const [isAdminUnlocked, setIsAdminUnlocked] = useState(false);
  const [isSessionChecking, setIsSessionChecking] = useState(true);
  const [rememberLogin, setRememberLogin] = useState(true);
  const [adminSessionEmail, setAdminSessionEmail] = useState<string | null>(null);
  
  // 3-Faktor Admin Login States (Email, Password, PIN)
  const [adminEmailInput, setAdminEmailInput] = useState('');
  const [adminPasswordInput, setAdminPasswordInput] = useState('');
  const [adminPinInput, setAdminPinInput] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [showPin, setShowPin] = useState(false);
  const [loginError, setLoginError] = useState<string | null>(null);
  const [errorField, setErrorField] = useState<'email' | 'password' | 'pin' | null>(null);
  const [isSubmittingLogin, setIsSubmittingLogin] = useState(false);

  const [copiedWebhook, setCopiedWebhook] = useState(false);
  const [isSimulating, setIsSimulating] = useState(false);

  // CMS Navigation State
  const [activeMenu, setActiveMenu] = useState<CMSMenuId>('overview');
  const [isMobileSidebarOpen, setIsMobileSidebarOpen] = useState(false);

  // Form states for adding new buyer (manual backup)
  const [newEmail, setNewEmail] = useState('');
  const [newName, setNewName] = useState('');
  const [newTier, setNewTier] = useState<UserTier>('ultimate');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedTierFilter, setSelectedTierFilter] = useState<UserTier | 'all'>('all');
  const [activityFilter, setActivityFilter] = useState<ActivityFilterType>('all');
  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);
  const [now, setNow] = useState(0);

  // Dynamic Roadmap & Lab Fitur Store
  const {
    roadmapFeatures,
    roadmapStorageMode,
    addRoadmapFeature,
    updateRoadmapFeature,
    deleteRoadmapFeature,
    resetRoadmapFeatures,
    toggleRoadmapMilestone,
    toggleRoadmapFeatureDraft,
    syncRoadmapFromServer,
    broadcastRoadmapToServer,
    featureVotes,
    resetFeatureVotes,
    userFeatureRequests,
    deleteFeatureRequest,
    inspirationalQuotes,
    addQuote,
    updateQuote,
    deleteQuote,
    toggleQuoteActive,
    broadcastQuotesToServer,
    syncQuotesFromServer,
  } = useJalurLangitStore();

  // Quote Manager State
  const [quoteFilterCat, setQuoteFilterCat] = useState<QuoteCategory | 'all'>('all');
  const [isQuoteModalOpen, setIsQuoteModalOpen] = useState(false);
  const [editingQuoteId, setEditingQuoteId] = useState<string | null>(null);
  const [quoteText, setQuoteText] = useState('');
  const [quoteAuthor, setQuoteAuthor] = useState('');
  const [quoteCategory, setQuoteCategory] = useState<QuoteCategory>('nasehat');
  const [quoteIsActive, setQuoteIsActive] = useState(true);
  const [quoteSaveLoading, setQuoteSaveLoading] = useState(false);
  const [quoteSaveSuccess, setQuoteSaveSuccess] = useState<string | null>(null);

  // Roadmap Form & Modal State
  const [isRoadmapModalOpen, setIsRoadmapModalOpen] = useState(false);
  const [editingRoadmapId, setEditingRoadmapId] = useState<string | null>(null);
  const [roadmapTitle, setRoadmapTitle] = useState('');
  const [roadmapCategory, setRoadmapCategory] = useState<'ibadah' | 'produktivitas' | 'audio' | 'finansial' | 'doa'>('ibadah');
  const [roadmapStatus, setRoadmapStatus] = useState<FeatureStatus>('dalam_pengerjaan');
  const [roadmapStatusLabel, setRoadmapStatusLabel] = useState('');
  const [roadmapProgress, setRoadmapProgress] = useState(50);
  const [roadmapTarget, setRoadmapTarget] = useState('Desember 2026');
  const [roadmapIcon, setRoadmapIcon] = useState<'Compass' | 'FileText' | 'Calculator' | 'Headphones' | 'Mail' | 'Sparkles'>('Sparkles');
  const [roadmapDescription, setRoadmapDescription] = useState('');
  const [roadmapHighlights, setRoadmapHighlights] = useState<string[]>([]);
  const [roadmapMilestones, setRoadmapMilestones] = useState<RoadmapMilestone[]>([]);
  const [roadmapIsDraft, setRoadmapIsDraft] = useState(false);
  const [roadmapFilterTab, setRoadmapFilterTab] = useState<'all' | 'published' | 'draft'>('all');
  const [highlightInput, setHighlightInput] = useState('');
  const [roadmapSuccessMessage, setRoadmapSuccessMessage] = useState<string | null>(null);

  // AI Roadmap Generator States
  const [isAIInspirationModalOpen, setIsAIInspirationModalOpen] = useState(false);
  const [aiInspirationCategory, setAiInspirationCategory] = useState<string>('all');
  const [aiSearchPrompt, setAiSearchPrompt] = useState('');
  const [currentAIIdea, setCurrentAIIdea] = useState<GeneratedRoadmapIdea | null>(null);
  const [isAIGenerating, setIsAIGenerating] = useState(false);
  const [aiModalInlinePrompt, setAiModalInlinePrompt] = useState('');

  // Server Data Synchronization States
  const [isSyncingServer, setIsSyncingServer] = useState(false);
  const [lastSyncTime, setLastSyncTime] = useState<string | null>(null);

  const syncBuyersFromServer = async () => {
    setIsSyncingServer(true);
    try {
      // 1. Sinkronkan Daftar Pembeli Terdaftar dari Server (otomatis dari Lynk.id webhook)
      const res = await fetch('/api/admin/buyers', { cache: 'no-store' });
      if (res.status === 401) {
        // Sesi admin di server sudah berakhir -> kembali ke layar login
        setIsAdminUnlocked(false);
        setLoginError('Sesi admin berakhir. Silakan login ulang.');
        return;
      }
      if (res.ok) {
        const data = await res.json();
        if (data.success && Array.isArray(data.buyers) && data.buyers.length > 0) {
          syncWithServerBuyers(data.buyers);
        }
      }

      // 2. Sinkronkan Roadmap Fitur dari Server (mode Admin menjaga agar draf lokal tidak tertimpa cold-start server)
      await syncRoadmapFromServer({ isAdminContext: true });

      const timeStr = new Date().toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' });
      setLastSyncTime(timeStr);
    } catch (err) {
      console.error('Gagal sinkronisasi data dari server:', err);
    } finally {
      setIsSyncingServer(false);
    }
  };

  useEffect(() => {
    if (isAdminUnlocked) {
      syncBuyersFromServer();
    }
  }, [isAdminUnlocked]);

  useEffect(() => {
    setNow(Date.now());
    const timer = setInterval(() => {
      setNow(Date.now());
    }, 30000);
    return () => clearInterval(timer);
  }, []);

  // Sesi Login Admin diverifikasi oleh server (cookie httpOnly), bukan localStorage
  useEffect(() => {
    if (typeof window === 'undefined') return;
    // Bersihkan sisa sesi & kredensial lama (versi sebelumnya menyimpan password di browser)
    try {
      localStorage.removeItem('jalur_langit_admin_session_v1');
      sessionStorage.removeItem('jalur_langit_admin_session_v1');
      localStorage.removeItem('jalur_langit_admin_saved_creds_v1');
    } catch {
      // abaikan
    }

    let cancelled = false;
    fetch('/api/admin/session', { cache: 'no-store' })
      .then((res) => res.json())
      .then((data) => {
        if (cancelled) return;
        if (data?.authenticated) {
          setIsAdminUnlocked(true);
          setAdminSessionEmail(data.email || null);
        } else if (data?.configured === false) {
          setLoginError('Login admin belum dikonfigurasi di server. Isi ADMIN_EMAIL, ADMIN_PASSWORD, ADMIN_PIN, dan ADMIN_API_SECRET di Environment Variables.');
        }
      })
      .catch((err) => console.warn('Gagal memeriksa sesi admin:', err))
      .finally(() => {
        if (!cancelled) setIsSessionChecking(false);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  // URL mengikuti domain yang sedang dipakai (mis. jalur-langitku.vercel.app atau domain kustom)
  const [appOrigin, setAppOrigin] = useState('');
  useEffect(() => {
    setAppOrigin(window.location.origin);
  }, []);
  const webhookEndpointUrl = `${appOrigin}/api/webhook/lynkid`;
  const universalLoginUrl = `${appOrigin}/login`;

  // Verifikasi 3 Faktor (Email + Password + PIN) dilakukan di server
  const handleAdminLogin = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    setIsSubmittingLogin(true);
    setLoginError(null);
    setErrorField(null);

    try {
      const res = await fetch('/api/admin/session', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          email: adminEmailInput.trim(),
          password: adminPasswordInput,
          pin: adminPinInput.trim(),
          remember: rememberLogin,
        }),
      });
      const data = await res.json().catch(() => ({}));

      if (res.ok && data.success) {
        setIsAdminUnlocked(true);
        setAdminSessionEmail(data.email || null);
        setAdminPasswordInput('');
        setAdminPinInput('');
      } else {
        setLoginError(data.message || 'Kredensial admin tidak valid.');
      }
    } catch (err) {
      console.warn('Gagal menghubungi server login admin:', err);
      setLoginError('Tidak dapat terhubung ke server. Periksa koneksi internet Anda.');
    } finally {
      setIsSubmittingLogin(false);
    }
  };

  const handleLockAdmin = async () => {
    if (window.confirm('Kunci panel admin sekarang? Sesi aktif di perangkat ini akan ditutup.')) {
      try {
        await fetch('/api/admin/session', { method: 'DELETE' });
      } catch (err) {
        console.warn('Gagal menghapus sesi admin di server:', err);
      }
      setIsAdminUnlocked(false);
      setAdminSessionEmail(null);
      setLoginError(null);
      setErrorField(null);
    }
  };

  // Helper & Handler Manajemen Roadmap Fitur CMS
  const getStatusMeta = (status: FeatureStatus) => {
    switch (status) {
      case 'segera_rilis':
        return {
          defaultLabel: 'Segera Rilis • v1.4',
          badgeColor: 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950/90 dark:text-emerald-300 border-emerald-300 dark:border-emerald-700'
        };
      case 'dalam_pengerjaan':
        return {
          defaultLabel: 'Sedang Dikembangkan',
          badgeColor: 'bg-amber-100 text-amber-800 dark:bg-amber-950/90 dark:text-amber-300 border-amber-300 dark:border-amber-700'
        };
      case 'tahap_riset':
        return {
          defaultLabel: 'Tahap Desain & Fiqih',
          badgeColor: 'bg-sky-100 text-sky-800 dark:bg-sky-950/90 dark:text-sky-300 border-sky-300 dark:border-sky-700'
        };
      case 'rencana':
      default:
        return {
          defaultLabel: 'Rencana Pembaruan',
          badgeColor: 'bg-purple-100 text-purple-800 dark:bg-purple-950/90 dark:text-purple-300 border-purple-300 dark:border-purple-700'
        };
    }
  };

  const renderAdminFeatureIcon = (iconName: RoadmapFeatureItem['iconName']) => {
    const iconClass = "w-5 h-5";
    switch (iconName) {
      case 'Compass':
        return <Compass className={iconClass} />;
      case 'FileText':
        return <FileText className={iconClass} />;
      case 'Calculator':
        return <Calculator className={iconClass} />;
      case 'Headphones':
        return <Headphones className={iconClass} />;
      case 'Mail':
        return <Mail className={iconClass} />;
      default:
        return <Sparkles className={iconClass} />;
    }
  };

  const handleOpenAddRoadmap = () => {
    setEditingRoadmapId(null);
    setRoadmapTitle('');
    setRoadmapCategory('ibadah');
    const initialMilestones = DEFAULT_ROADMAP_MILESTONES.map(m => ({ ...m, isCompleted: false }));
    setRoadmapMilestones(initialMilestones);
    const calc = calculateMilestoneProgress(initialMilestones);
    setRoadmapStatus(calc.status);
    setRoadmapStatusLabel(calc.statusLabel);
    setRoadmapProgress(calc.progressPercent);
    setRoadmapTarget('Desember 2026');
    setRoadmapIcon('Sparkles');
    setRoadmapDescription('');
    setRoadmapHighlights(['Fitur Terintegrasi Otomatis', 'Mendukung Penuh Mode Offline']);
    setRoadmapIsDraft(false);
    setHighlightInput('');
    setIsRoadmapModalOpen(true);
  };

  const handleOpenEditRoadmap = (feat: RoadmapFeatureItem) => {
    setEditingRoadmapId(feat.id);
    setRoadmapTitle(feat.title);
    setRoadmapCategory(feat.category);
    setRoadmapStatus(feat.status);
    setRoadmapStatusLabel(feat.statusLabel);
    setRoadmapProgress(feat.progressPercent);
    setRoadmapTarget(feat.estimatedRelease);
    setRoadmapIcon(feat.iconName);
    setRoadmapDescription(feat.description);
    setRoadmapHighlights([...feat.highlights]);
    setRoadmapIsDraft(!!feat.isDraft);
    const currentMilestones = feat.milestones && feat.milestones.length > 0
      ? feat.milestones.map(m => ({ ...m }))
      : DEFAULT_ROADMAP_MILESTONES.map((m, idx) => ({
          ...m,
          isCompleted: (feat.progressPercent || 0) >= (idx + 1) * 20 - 5
        }));
    setRoadmapMilestones(currentMilestones);
    setHighlightInput('');
    setIsRoadmapModalOpen(true);
  };

  const handleToggleModalMilestone = (mId: string) => {
    const updated = roadmapMilestones.map((m) => {
      if (m.id === mId) {
        return { ...m, isCompleted: !m.isCompleted };
      }
      return m;
    });
    setRoadmapMilestones(updated);
    const calc = calculateMilestoneProgress(updated);
    setRoadmapProgress(calc.progressPercent);
    setRoadmapStatus(calc.status);
    setRoadmapStatusLabel(calc.statusLabel);
  };

  const handleSaveRoadmap = (e: React.FormEvent) => {
    e.preventDefault();
    if (!roadmapTitle.trim() || !roadmapDescription.trim()) return;

    const meta = getStatusMeta(roadmapStatus);
    const finalLabel = roadmapStatusLabel.trim() || meta.defaultLabel;

    if (editingRoadmapId) {
      updateRoadmapFeature(editingRoadmapId, {
        title: roadmapTitle.trim(),
        category: roadmapCategory,
        status: roadmapStatus,
        statusLabel: finalLabel,
        badgeColor: meta.badgeColor,
        progressPercent: Number(roadmapProgress),
        estimatedRelease: roadmapTarget.trim(),
        iconName: roadmapIcon,
        description: roadmapDescription.trim(),
        highlights: roadmapHighlights.length > 0 ? roadmapHighlights : ['Fitur Inovasi Terintegrasi'],
        milestones: roadmapMilestones,
        isDraft: roadmapIsDraft
      });
      setRoadmapSuccessMessage(`Inovasi "${roadmapTitle}" berhasil diperbarui (${roadmapIsDraft ? 'Mode Draf' : 'Tampil di Dashboard'})!`);
    } else {
      addRoadmapFeature({
        title: roadmapTitle.trim(),
        category: roadmapCategory,
        status: roadmapStatus,
        statusLabel: finalLabel,
        badgeColor: meta.badgeColor,
        progressPercent: Number(roadmapProgress),
        estimatedRelease: roadmapTarget.trim(),
        iconName: roadmapIcon,
        description: roadmapDescription.trim(),
        highlights: roadmapHighlights.length > 0 ? roadmapHighlights : ['Fitur Inovasi Terintegrasi'],
        milestones: roadmapMilestones,
        isDraft: roadmapIsDraft
      });
      setRoadmapSuccessMessage(`Inovasi baru "${roadmapTitle}" berhasil ditambahkan (${roadmapIsDraft ? 'Tersimpan sebagai Draf' : 'Langsung Tampil di Dashboard'})!`);
    }

    setIsRoadmapModalOpen(false);
    setTimeout(() => setRoadmapSuccessMessage(null), 5000);
  };

  const handleDeleteRoadmap = (id: string, title: string) => {
    if (window.confirm(`Yakin ingin menghapus inovasi "${title}" dari roadmap? Fitur ini tidak akan lagi tampil di halaman publik aplikasi.`)) {
      deleteRoadmapFeature(id);
      setRoadmapSuccessMessage(`Inovasi "${title}" berhasil dihapus.`);
      setTimeout(() => setRoadmapSuccessMessage(null), 4000);
    }
  };

  const handleResetRoadmapToDefault = () => {
    if (window.confirm('Yakin ingin mereset seluruh daftar roadmap inovasi ke pengaturan default bawaan aplikasi?')) {
      resetRoadmapFeatures();
      setRoadmapSuccessMessage('Roadmap inovasi berhasil dikembalikan ke 5 fitur default bawaan!');
      setTimeout(() => setRoadmapSuccessMessage(null), 4000);
    }
  };

  const handleResetWhitelistToOwnerOnly = () => {
    if (window.confirm('Yakin ingin mereset daftar pembeli? Semua akun pembeli dummy/tes akan dibersihkan, dan hanya tersisa akun Owner (Superuser).')) {
      resetWhitelistToOwnerOnly();
      alert('Daftar pembeli berhasil direset! Sekarang hanya tersisa akun Owner sebagai Superuser.');
    }
  };

  const handleResetAllVotes = () => {
    if (window.confirm('Yakin ingin mereset seluruh perolehan suara vote inovasi menjadi 0? Suara akan dimulai murni dari awal oleh pengguna nyata.')) {
      resetFeatureVotes();
      setRoadmapSuccessMessage('Semua suara vote berhasil direset menjadi 0!');
      setTimeout(() => setRoadmapSuccessMessage(null), 4000);
    }
  };

  // ================= AI ROADMAP GENERATOR HANDLERS =================
  const handleOpenAIInspirationModal = (cat?: string) => {
    const selectedCat = cat || aiInspirationCategory;
    const idea = getRandomAIInnovation(selectedCat);
    setCurrentAIIdea(idea);
    setAiSearchPrompt('');
    setIsAIInspirationModalOpen(true);
  };

  const handleRandomizeAIIdea = (cat?: string) => {
    setIsAIGenerating(true);
    setTimeout(() => {
      const selectedCat = cat || aiInspirationCategory;
      const idea = getRandomAIInnovation(selectedCat);
      setCurrentAIIdea(idea);
      setIsAIGenerating(false);
    }, 250);
  };

  const handleSearchAIIdea = () => {
    if (!aiSearchPrompt.trim()) return;
    setIsAIGenerating(true);
    setTimeout(() => {
      const idea = generateInnovationFromPrompt(aiSearchPrompt);
      setCurrentAIIdea(idea);
      setIsAIGenerating(false);
    }, 300);
  };

  const handleApplyAIIdeaToForm = (ideaToApply?: GeneratedRoadmapIdea) => {
    const idea = ideaToApply || currentAIIdea;
    if (!idea) return;

    setEditingRoadmapId(null);
    setRoadmapTitle(idea.title);
    setRoadmapCategory(idea.category);
    setRoadmapStatus(idea.status);
    setRoadmapStatusLabel(idea.statusLabel);
    setRoadmapProgress(idea.progressPercent);
    setRoadmapTarget(idea.targetRelease);
    setRoadmapIcon(idea.iconName);
    setRoadmapDescription(idea.description);
    setRoadmapHighlights([...idea.highlights]);
    setRoadmapMilestones(idea.milestones.map(m => ({ ...m })));
    setRoadmapIsDraft(false);
    setHighlightInput('');
    setAiModalInlinePrompt('');
    setIsAIInspirationModalOpen(false);
    setIsRoadmapModalOpen(true);
  };

  const handleInlineAIRandomize = () => {
    setIsAIGenerating(true);
    setTimeout(() => {
      const idea = getRandomAIInnovation(roadmapCategory);
      setRoadmapTitle(idea.title);
      setRoadmapCategory(idea.category);
      setRoadmapStatus(idea.status);
      setRoadmapStatusLabel(idea.statusLabel);
      setRoadmapProgress(idea.progressPercent);
      setRoadmapTarget(idea.targetRelease);
      setRoadmapIcon(idea.iconName);
      setRoadmapDescription(idea.description);
      setRoadmapHighlights([...idea.highlights]);
      setRoadmapMilestones(idea.milestones.map(m => ({ ...m })));
      setIsAIGenerating(false);
    }, 250);
  };

  const handleInlineAIGenerateFromPrompt = () => {
    if (!aiModalInlinePrompt.trim()) return;
    setIsAIGenerating(true);
    setTimeout(() => {
      const idea = generateInnovationFromPrompt(aiModalInlinePrompt);
      setRoadmapTitle(idea.title);
      setRoadmapCategory(idea.category);
      setRoadmapStatus(idea.status);
      setRoadmapStatusLabel(idea.statusLabel);
      setRoadmapProgress(idea.progressPercent);
      setRoadmapTarget(idea.targetRelease);
      setRoadmapIcon(idea.iconName);
      setRoadmapDescription(idea.description);
      setRoadmapHighlights([...idea.highlights]);
      setRoadmapMilestones(idea.milestones.map(m => ({ ...m })));
      setIsAIGenerating(false);
    }, 300);
  };

  const handleAIGenerateHighlightsOnly = () => {
    const generated = generateSmartHighlights(roadmapTitle || 'Inovasi Fitur Baru', roadmapCategory);
    setRoadmapHighlights(generated);
  };

  const handleConvertUserRequest = (req: FeatureUserRequest) => {
    setEditingRoadmapId(null);
    setRoadmapTitle(req.text.slice(0, 45) + (req.text.length > 45 ? '...' : ''));
    setRoadmapCategory('ibadah');
    setRoadmapStatus('tahap_riset');
    setRoadmapStatusLabel('Aspirasi User • Tahap Desain');
    setRoadmapProgress(25);
    setRoadmapTarget('2027');
    setRoadmapIcon('Sparkles');
    setRoadmapDescription(req.text);
    setRoadmapHighlights(['Diambil langsung dari aspirasi pengguna', 'Fitur terpilih Jalur Langit Lab']);
    setHighlightInput('');
    setIsRoadmapModalOpen(true);
  };

  const handleAddHighlight = () => {
    if (highlightInput.trim()) {
      setRoadmapHighlights([...roadmapHighlights, highlightInput.trim()]);
      setHighlightInput('');
    }
  };

  const handleRemoveHighlight = (idx: number) => {
    setRoadmapHighlights(roadmapHighlights.filter((_, i) => i !== idx));
  };

  const handleCopyWebhook = () => {
    navigator.clipboard.writeText(webhookEndpointUrl);
    setCopiedWebhook(true);
    setTimeout(() => setCopiedWebhook(false), 3000);
  };

  // Simulasi Webhook Lynk.id Otomatis (Menguji Alur Sequence Diagram)
  const handleSimulateWebhook = async (tier: UserTier) => {
    setIsSimulating(true);
    const mockNames = {
      starter: 'Rina Marlina (Tes Lynk.id)',
      ultimate: 'Dewi Lestari (Tes Lynk.id)',
      vip: 'Ahmad Fauzi (Tes Lynk.id)'
    };
    const mockPrices = { starter: 49000, ultimate: 89000, vip: 149000 };
    const randomSuffix = Math.floor(100 + Math.random() * 900);
    const mockEmail = `pembeli.${tier}${randomSuffix}@gmail.com`;

    try {
      const res = await fetch('/api/webhook/lynkid', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          order_id: `LYNK-SIM-${Date.now().toString().slice(-6)}`,
          customer: {
            email: mockEmail,
            name: mockNames[tier]
          },
          product_name: `Jalur Langit - ${TIER_CONFIG[tier].name}`,
          amount: mockPrices[tier],
          status: 'PAID'
        })
      });

      const data = await res.json();
      if (res.ok && data.success && data.buyer) {
        addBuyerToWhitelist(data.buyer);
        alert(
          `⚡ SIMULASI WEBHOOK SUKSES!\n\nLynk.id berhasil mengirim data pembayaran secara OTOMATIS ke server:\n` +
          `• Email: ${data.buyer.email}\n` +
          `• Nama: ${data.buyer.name}\n` +
          `• Paket: ${data.buyer.tierLabel}\n\n` +
          `Akun ini sekarang SUDAH BISA LANGSUNG LOGIN di halaman /login tanpa perlu input manual lagi!`
        );
      } else {
        alert('Gagal mengirim simulasi: ' + (data.message || 'Error'));
      }
    } catch (err) {
      console.error(err);
      alert('Gagal memanggil endpoint webhook.');
    } finally {
      setIsSimulating(false);
    }
  };

  // Simulasi Webhook Lynk.id Otomatis (Menguji Alur Upgrade Lisensi)
  const handleSimulateUpgrade = async () => {
    setIsSimulating(true);
    // Cari pembeli starter yang ada di whitelist, atau default ke pembeli starter tes
    const existingStarter = whitelist.find((b) => b.tier === 'starter');
    const targetEmail = existingStarter ? existingStarter.email : 'pembeli.starter@gmail.com';
    const targetName = existingStarter ? existingStarter.name : 'Rina Marlina (Tes Upgrade)';

    try {
      const res = await fetch('/api/webhook/lynkid', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          order_id: `LYNK-UPG-${Date.now().toString().slice(-6)}`,
          customer: {
            email: targetEmail,
            name: targetName
          },
          product_name: 'Jalur Langit - Paket VIP Ultimate + Lab',
          amount: 149000,
          status: 'PAID'
        })
      });

      const data = await res.json();
      if (res.ok && data.success && data.buyer) {
        addBuyerToWhitelist(data.buyer);
        alert(
          `🚀 SIMULASI UPGRADE SUKSES!\n\nLynk.id berhasil memproses pembayaran upgrade:\n` +
          `• Email: ${data.buyer.email}\n` +
          `• Nama: ${data.buyer.name}\n` +
          `• Paket Baru: ${data.buyer.tierLabel} (VIP)\n` +
          `• Order ID Baru: ${data.buyer.orderId}\n\n` +
          `Hak akses pembeli (${targetEmail}) otomatis naik ke VIP! Seluruh 7 tab terbuka seketika tanpa menghapus data amalan lamanya.`
        );
      } else {
        alert('Gagal mengirim simulasi upgrade: ' + (data.message || 'Error'));
      }
    } catch (err) {
      console.error(err);
      alert('Gagal memanggil endpoint webhook upgrade.');
    } finally {
      setIsSimulating(false);
    }
  };

  const handleAddBuyer = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newEmail.trim() || !newName.trim()) return;

    const newBuyer: AuthUser = {
      email: newEmail.trim().toLowerCase(),
      name: newName.trim(),
      tier: newTier,
      tierLabel: TIER_CONFIG[newTier].name,
      purchasedAt: new Date().toISOString(),
      orderId: `LYNK-MANUAL-${Date.now().toString().slice(-5)}`,
      lastActiveAt: new Date().toISOString()
    };

    addBuyerToWhitelist(newBuyer);

    // Kirim juga ke server cloud agar sinkron dengan HP pembeli
    try {
      await fetch('/api/admin/buyers', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(newBuyer)
      });
    } catch (err) {
      console.warn('Gagal simpan pembeli manual ke server:', err);
    }

    setNewEmail('');
    setNewName('');
    alert(`Alhamdulillah, akses untuk ${newBuyer.email} (${TIER_CONFIG[newTier].name}) berhasil ditambahkan dan disinkronkan ke server!`);
  };

  const handleUpdateBuyerTier = async (email: string, tier: UserTier) => {
    updateBuyerTier(email, tier);
    try {
      await fetch('/api/admin/buyers', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, tier })
      });
    } catch (err) {
      console.warn('Gagal update tier pembeli ke server:', err);
    }
  };

  const handleDeleteBuyer = async (email: string) => {
    if (confirm(`Hapus akses untuk ${email}? Lisensi pembeli ini akan dicabut baik di cache lokal maupun di server cloud.`)) {
      removeBuyerFromWhitelist(email);
      try {
        await fetch(`/api/admin/buyers?email=${encodeURIComponent(email)}`, {
          method: 'DELETE'
        });
      } catch (err) {
        console.warn('Gagal hapus pembeli di server:', err);
      }
    }
  };

  const handleExportData = () => {
    const jsonString = JSON.stringify(whitelist, null, 2);
    const blob = new Blob([jsonString], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `whitelist-pembeli-lynkid-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  // Metrics calculation
  const totalBuyers = whitelist.length;
  const starterCount = whitelist.filter(b => b.tier === 'starter').length;
  const ultimateCount = whitelist.filter(b => b.tier === 'ultimate').length;
  const vipCount = whitelist.filter(b => b.tier === 'vip').length;

  const estimatedRevenue = (starterCount * 49000) + (ultimateCount * 89000) + (vipCount * 149000);

  // Active Users calculations
  const referenceTime = now || 1763520000000;
  const FIFTEEN_MINUTES = 15 * 60 * 1000;
  const ONE_DAY = 24 * 60 * 60 * 1000;

  const onlineCount = whitelist.filter((b) => {
    if (!b.lastActiveAt) return false;
    const diff = referenceTime - new Date(b.lastActiveAt).getTime();
    return diff >= 0 && diff <= FIFTEEN_MINUTES;
  }).length;

  const todayCount = whitelist.filter((b) => {
    if (!b.lastActiveAt) return false;
    const diff = referenceTime - new Date(b.lastActiveAt).getTime();
    return diff >= 0 && diff <= ONE_DAY;
  }).length;

  // Filtered buyers (search query + tier filter + activity presence filter)
  const filteredBuyers = whitelist.filter((b) => {
    const matchesSearch =
      b.email.toLowerCase().includes(searchQuery.toLowerCase()) ||
      b.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      b.orderId.toLowerCase().includes(searchQuery.toLowerCase());
    const matchesTier =
      selectedTierFilter === 'all' || b.tier === selectedTierFilter;

    let matchesActivity = true;
    if (activityFilter === 'online') {
      if (!b.lastActiveAt) matchesActivity = false;
      else {
        const diff = referenceTime - new Date(b.lastActiveAt).getTime();
        matchesActivity = diff >= 0 && diff <= FIFTEEN_MINUTES;
      }
    } else if (activityFilter === 'today') {
      if (!b.lastActiveAt) matchesActivity = false;
      else {
        const diff = referenceTime - new Date(b.lastActiveAt).getTime();
        matchesActivity = diff >= 0 && diff <= ONE_DAY;
      }
    }

    return matchesSearch && matchesTier && matchesActivity;
  });

  // Pagination calculation
  const totalItems = filteredBuyers.length;
  const totalPages = Math.max(1, Math.ceil(totalItems / pageSize));
  const safeCurrentPage = Math.min(currentPage, totalPages);
  const startIndex = (safeCurrentPage - 1) * pageSize;
  const endIndex = Math.min(startIndex + pageSize, totalItems);
  const paginatedBuyers = filteredBuyers.slice(startIndex, endIndex);

  const handleSelectTierFilter = (tier: UserTier | 'all') => {
    setSelectedTierFilter(tier);
    setCurrentPage(1);
  };

  const handleSearchChange = (query: string) => {
    setSearchQuery(query);
    setCurrentPage(1);
  };

  // Menu items list for CMS Sidebar
  const CMS_MENU_ITEMS: Array<{
    id: CMSMenuId;
    label: string;
    icon: typeof LayoutDashboard;
    badge?: string;
    badgeColor?: string;
    group: 'UTAMA' | 'MANAJEMEN LISENSI' | 'SISTEM & EKSPANSI';
  }> = [
    { id: 'overview', label: 'Ringkasan & Metrik', icon: LayoutDashboard, group: 'UTAMA' },
    { 
      id: 'presence', 
      label: 'User Aktif (Presence)', 
      icon: Activity, 
      badge: `${onlineCount} Online`, 
      badgeColor: 'bg-emerald-100 dark:bg-emerald-500/20 text-emerald-800 dark:text-emerald-300 border border-emerald-300 dark:border-emerald-400/30 font-bold',
      group: 'UTAMA' 
    },
    { 
      id: 'buyers', 
      label: 'Daftar Pembeli', 
      icon: Users, 
      badge: `${totalBuyers}`, 
      group: 'MANAJEMEN LISENSI' 
    },
    { id: 'add-buyer', label: 'Tambah Akses Manual', icon: UserPlus, group: 'MANAJEMEN LISENSI' },
    { 
      id: 'webhook', 
      label: 'Webhook Lynk.id', 
      icon: Webhook, 
      badge: 'Auto ⚡', 
      badgeColor: 'bg-amber-100 dark:bg-amber-500/20 text-amber-800 dark:text-amber-300 border border-amber-300 dark:border-amber-400/30 font-bold',
      group: 'SISTEM & EKSPANSI' 
    },
    { 
      id: 'roadmap', 
      label: 'Roadmap & Lab Fitur', 
      icon: Map, 
      badge: `${roadmapFeatures ? roadmapFeatures.length : 5} Fitur`, 
      group: 'SISTEM & EKSPANSI' 
    },
    { 
      id: 'quotes', 
      label: 'Nasehat, Doa & Motivasi', 
      icon: BookOpen, 
      badge: `${inspirationalQuotes ? inspirationalQuotes.filter(q => q.isActive).length : 0} Aktif`, 
      badgeColor: 'bg-amber-100 dark:bg-amber-500/20 text-amber-800 dark:text-amber-300 border border-amber-300 dark:border-amber-400/30 font-bold',
      group: 'SISTEM & EKSPANSI' 
    },
    { 
      id: 'admin-auth', 
      label: 'Pengaturan Login Admin', 
      icon: KeyRound, 
      badge: 'Email, Pass, PIN', 
      badgeColor: 'bg-amber-100 dark:bg-amber-500/20 text-amber-800 dark:text-amber-300 border border-amber-300 dark:border-amber-400/30 font-bold', 
      group: 'SISTEM & EKSPANSI' 
    },
    { id: 'settings', label: 'Pengaturan & Backup', icon: Settings, group: 'SISTEM & EKSPANSI' },
    { id: 'all', label: 'Semua Tampilan (Full)', icon: Layers, group: 'SISTEM & EKSPANSI' }
  ];

  if (isSessionChecking) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#f7f5f0] dark:bg-[#08120d]">
        <div className="flex flex-col items-center gap-3 animate-fade-in">
          <RefreshCw className="w-6 h-6 text-emerald-600 dark:text-emerald-400 animate-spin" />
          <span className="text-xs font-bold text-stone-600 dark:text-stone-300">Memeriksa sesi login admin...</span>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#f7f5f0] dark:bg-[#08120d] text-[#1c2e26] dark:text-[#f0f7f3] transition-colors select-none">
      
      {/* 1. SECURITY GATE 3-FAKTOR: EMAIL + PASSWORD + PIN UNTUK ADMIN */}
      {!isAdminUnlocked && (
        <div className="min-h-screen flex items-center justify-center p-4">
          <div className="w-full max-w-md p-6 sm:p-7 rounded-3xl bg-white dark:bg-emerald-950/60 border border-stone-200 dark:border-emerald-800 shadow-2xl space-y-4">
            
            {/* Header Icon & Title */}
            <div className="text-center space-y-2">
              <div className="w-14 h-14 rounded-2xl bg-gradient-to-tr from-emerald-800 to-teal-600 text-white mx-auto flex items-center justify-center shadow-lg shadow-emerald-900/20">
                <ShieldCheck className="w-8 h-8 text-amber-300" />
              </div>
              <div>
                <span className="px-2.5 py-0.5 rounded-full bg-emerald-100 dark:bg-emerald-900/60 text-emerald-800 dark:text-emerald-300 text-[10px] font-extrabold uppercase tracking-wider">
                  Super Admin Authentication
                </span>
                <h2 className="text-xl font-bold font-serif text-stone-900 dark:text-stone-100 mt-1">
                  Login Panel Admin CMS
                </h2>
                <p className="text-xs text-stone-500 dark:text-stone-400 mt-0.5">
                  Sesi login tersimpan otomatis di perangkat ini agar tidak perlu login berulang saat refresh.
                </p>
              </div>
            </div>

            {/* Error Notification Alert */}
            {loginError && (
              <div className="p-3.5 rounded-2xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800 text-rose-800 dark:text-rose-200 text-xs flex items-start gap-2.5 animate-shake">
                <AlertCircle className="w-4 h-4 text-rose-600 dark:text-rose-400 shrink-0 mt-0.5" />
                <div className="space-y-0.5">
                  <span className="font-bold block">Autentikasi Gagal:</span>
                  <p className="leading-snug text-[11px]">{loginError}</p>
                </div>
              </div>
            )}

            {/* Form 3 Faktor: Email + Password + PIN */}
            <form onSubmit={handleAdminLogin} className="space-y-3">
              {/* Field 1: Email Admin */}
              <div className="space-y-1">
                <label className="text-[11px] font-bold text-stone-700 dark:text-stone-300 flex items-center justify-between">
                  <span className="flex items-center gap-1.5">
                    <Mail className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
                    <span>Email Admin</span>
                  </span>
                  {errorField === 'email' && <span className="text-[10px] text-rose-500 font-semibold">Periksa Email</span>}
                </label>
                <div className="relative">
                  <input
                    type="email"
                    required
                    autoFocus
                    value={adminEmailInput}
                    onChange={(e) => {
                      setAdminEmailInput(e.target.value);
                      if (loginError) setLoginError(null);
                    }}
                    placeholder="Masukkan email"
                    className={`w-full px-3.5 py-2.5 rounded-xl bg-stone-50 dark:bg-emerald-900/30 border text-xs text-stone-900 dark:text-stone-100 focus:outline-none focus:ring-2 ${
                      errorField === 'email'
                        ? 'border-rose-400 focus:ring-rose-400'
                        : 'border-stone-300 dark:border-emerald-700 focus:ring-emerald-500'
                    }`}
                  />
                </div>
              </div>

              {/* Field 2: Password Admin */}
              <div className="space-y-1">
                <label className="text-[11px] font-bold text-stone-700 dark:text-stone-300 flex items-center justify-between">
                  <span className="flex items-center gap-1.5">
                    <Lock className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
                    <span>Password Admin</span>
                  </span>
                  {errorField === 'password' && <span className="text-[10px] text-rose-500 font-semibold">Password Salah</span>}
                </label>
                <div className="relative">
                  <input
                    type={showPassword ? 'text' : 'password'}
                    required
                    value={adminPasswordInput}
                    onChange={(e) => {
                      setAdminPasswordInput(e.target.value);
                      if (loginError) setLoginError(null);
                    }}
                    placeholder="Masukkan Password Admin"
                    className={`w-full pl-3.5 pr-10 py-2.5 rounded-xl bg-stone-50 dark:bg-emerald-900/30 border text-xs text-stone-900 dark:text-stone-100 focus:outline-none focus:ring-2 ${
                      errorField === 'password'
                        ? 'border-rose-400 focus:ring-rose-400'
                        : 'border-stone-300 dark:border-emerald-700 focus:ring-emerald-500'
                    }`}
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword(!showPassword)}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-stone-400 hover:text-stone-700 dark:hover:text-stone-200"
                    title={showPassword ? 'Sembunyikan Password' : 'Lihat Password'}
                  >
                    {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>

              {/* Field 3: PIN Keamanan Admin */}
              <div className="space-y-1">
                <label className="text-[11px] font-bold text-stone-700 dark:text-stone-300 flex items-center justify-between">
                  <span className="flex items-center gap-1.5">
                    <KeyRound className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
                    <span>PIN Keamanan Admin (4-6 Angka)</span>
                  </span>
                  {errorField === 'pin' && <span className="text-[10px] text-rose-500 font-semibold">PIN Salah</span>}
                </label>
                <div className="relative">
                  <input
                    type={showPin ? 'text' : 'password'}
                    inputMode="numeric"
                    required
                    value={adminPinInput}
                    onChange={(e) => {
                      setAdminPinInput(e.target.value);
                      if (loginError) setLoginError(null);
                    }}
                    placeholder="Masukkan PIN admin"
                    className={`w-full pl-3.5 pr-10 py-2.5 rounded-xl bg-stone-50 dark:bg-emerald-900/30 border font-mono tracking-widest text-xs text-stone-900 dark:text-stone-100 focus:outline-none focus:ring-2 ${
                      errorField === 'pin'
                        ? 'border-rose-400 focus:ring-rose-400'
                        : 'border-stone-300 dark:border-emerald-700 focus:ring-emerald-500'
                    }`}
                  />
                  <button
                    type="button"
                    onClick={() => setShowPin(!showPin)}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-stone-400 hover:text-stone-700 dark:hover:text-stone-200"
                    title={showPin ? 'Sembunyikan PIN' : 'Lihat PIN'}
                  >
                    {showPin ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>

              {/* Checkbox: Simpan Sesi & Kredensial Login */}
              <div className="pt-1 flex items-center justify-between">
                <label className="flex items-center gap-2 text-xs font-semibold text-stone-700 dark:text-stone-300 cursor-pointer select-none">
                  <input
                    type="checkbox"
                    checked={rememberLogin}
                    onChange={(e) => setRememberLogin(e.target.checked)}
                    className="w-4 h-4 rounded text-emerald-600 focus:ring-emerald-500 border-stone-300 dark:border-emerald-700 dark:bg-emerald-950 cursor-pointer"
                  />
                  <span>Ingat sesi login selama 30 hari di perangkat ini</span>
                </label>
              </div>

              {/* Tombol Submit */}
              <button
                type="submit"
                disabled={isSubmittingLogin}
                className="w-full mt-2 py-3 rounded-2xl bg-emerald-800 hover:bg-emerald-700 active:scale-98 text-white font-bold text-xs sm:text-sm shadow-md transition-all flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
              >
                <KeyRound className="w-4 h-4" />
                <span>Verifikasi &amp; Buka Panel Admin</span>
              </button>
            </form>

            {/* Shortcut ke Dashboard */}
            <div className="pt-2 border-t border-stone-100 dark:border-emerald-900/40 text-center">
              <Link
                href="/dashboard"
                className="text-xs font-bold text-stone-500 hover:text-stone-800 dark:hover:text-stone-200 flex items-center justify-center gap-1 mx-auto transition-colors"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                <span>Kembali ke Beranda Jalur Langit</span>
              </Link>
            </div>
          </div>
        </div>
      )}

      {/* 2. CMS DASHBOARD LAYOUT (UNLOCKED) */}
      {isAdminUnlocked && (
        <div className="flex min-h-screen">
          
          {/* Mobile Sidebar Overlay Backdrop */}
          {isMobileSidebarOpen && (
            <div 
              onClick={() => setIsMobileSidebarOpen(false)}
              className="fixed inset-0 bg-black/60 z-40 lg:hidden backdrop-blur-xs animate-fade-in"
            />
          )}

          {/* ======================= SIDEBAR CMS ======================= */}
          <aside className={`
            fixed lg:sticky top-0 left-0 h-screen w-64 sm:w-72 bg-white dark:bg-[#07150f] border-r border-stone-200 dark:border-emerald-900/60 z-50 flex flex-col justify-between transition-transform duration-300 ease-in-out shrink-0
            ${isMobileSidebarOpen ? 'translate-x-0 shadow-2xl' : '-translate-x-full lg:translate-x-0'}
          `}>
            
            {/* Sidebar Top: Logo Brand + Admin Identity */}
            <div className="p-4 sm:p-5 border-b border-stone-100 dark:border-emerald-900/40 space-y-3">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2.5">
                  <div className="w-9 h-9 rounded-xl bg-gradient-to-tr from-emerald-800 via-teal-700 to-emerald-950 text-amber-300 flex items-center justify-center shadow-md border border-amber-300/40">
                    <Moon className="w-5 h-5 fill-current" />
                  </div>
                  <div>
                    <h1 className="text-sm font-black font-serif text-stone-900 dark:text-stone-100 leading-tight">
                      Jalur Langit
                    </h1>
                    <span className="text-[10px] font-bold text-amber-700 dark:text-amber-400 uppercase tracking-wider">
                      CMS Control Center
                    </span>
                  </div>
                </div>

                {/* Mobile Close Button */}
                <button
                  type="button"
                  onClick={() => setIsMobileSidebarOpen(false)}
                  className="p-1.5 rounded-lg text-stone-400 hover:text-stone-700 lg:hidden"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              {/* Owner Profile Card */}
              <div className="p-2.5 rounded-xl bg-stone-50 dark:bg-emerald-950/50 border border-stone-200/80 dark:border-emerald-900/60 flex items-center gap-2.5">
                <div className="w-7 h-7 rounded-full bg-emerald-800 text-white font-bold text-xs flex items-center justify-center shadow-xs">
                  A
                </div>
                <div className="flex-1 min-w-0">
                  <div className="text-xs font-bold text-stone-900 dark:text-stone-100 truncate">
                    Agung Siswoyo
                  </div>
                  <div className="text-[10px] text-emerald-600 dark:text-emerald-400 flex items-center gap-1">
                    <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
                    <span>Super Admin / Owner</span>
                  </div>
                </div>
              </div>
            </div>

            {/* Sidebar Middle: Navigation Menu Groups */}
            <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-5 text-xs">
              
              {/* Group 1: UTAMA */}
              <div className="space-y-1">
                <div className="px-3 text-[10px] font-black uppercase tracking-wider text-stone-500 dark:text-emerald-400">
                  Ringkasan & Aktivitas
                </div>
                {CMS_MENU_ITEMS.filter(m => m.group === 'UTAMA').map((item) => {
                  const isActive = activeMenu === item.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => {
                        setActiveMenu(item.id);
                        setIsMobileSidebarOpen(false);
                      }}
                      className={`w-full flex items-center justify-between px-3 py-2 rounded-xl font-bold transition-all cursor-pointer ${
                        isActive
                          ? 'bg-emerald-800 text-white shadow-xs'
                          : 'text-stone-700 dark:text-stone-300 hover:bg-stone-100 dark:hover:bg-emerald-900/30'
                      }`}
                    >
                      <div className="flex items-center gap-2.5">
                        <item.icon className="w-4 h-4" />
                        <span>{item.label}</span>
                      </div>
                      {item.badge && (
                        <span className={`text-[10px] px-2 py-0.5 rounded-full font-bold ${item.badgeColor || 'bg-stone-200 dark:bg-emerald-900 text-stone-800 dark:text-stone-100'}`}>
                          {item.badge}
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>

              {/* Group 2: MANAJEMEN LISENSI */}
              <div className="space-y-1">
                <div className="px-3 text-[10px] font-black uppercase tracking-wider text-stone-500 dark:text-emerald-400">
                  Manajemen Pembeli
                </div>
                {CMS_MENU_ITEMS.filter(m => m.group === 'MANAJEMEN LISENSI').map((item) => {
                  const isActive = activeMenu === item.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => {
                        setActiveMenu(item.id);
                        setIsMobileSidebarOpen(false);
                      }}
                      className={`w-full flex items-center justify-between px-3 py-2 rounded-xl font-bold transition-all cursor-pointer ${
                        isActive
                          ? 'bg-emerald-800 text-white shadow-xs'
                          : 'text-stone-700 dark:text-stone-300 hover:bg-stone-100 dark:hover:bg-emerald-900/30'
                      }`}
                    >
                      <div className="flex items-center gap-2.5">
                        <item.icon className="w-4 h-4" />
                        <span>{item.label}</span>
                      </div>
                      {item.badge && (
                        <span className="text-[10px] px-2 py-0.5 rounded-full font-bold bg-stone-200 dark:bg-emerald-900 text-stone-800 dark:text-stone-100">
                          {item.badge}
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>

              {/* Group 3: SISTEM & EKSPANSI */}
              <div className="space-y-1">
                <div className="px-3 text-[10px] font-black uppercase tracking-wider text-stone-500 dark:text-emerald-400">
                  Sistem & Pengembangan
                </div>
                {CMS_MENU_ITEMS.filter(m => m.group === 'SISTEM & EKSPANSI').map((item) => {
                  const isActive = activeMenu === item.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => {
                        setActiveMenu(item.id);
                        setIsMobileSidebarOpen(false);
                      }}
                      className={`w-full flex items-center justify-between px-3 py-2 rounded-xl font-bold transition-all cursor-pointer ${
                        isActive
                          ? 'bg-emerald-800 text-white shadow-xs'
                          : 'text-stone-700 dark:text-stone-300 hover:bg-stone-100 dark:hover:bg-emerald-900/30'
                      }`}
                    >
                      <div className="flex items-center gap-2.5">
                        <item.icon className="w-4 h-4" />
                        <span>{item.label}</span>
                      </div>
                      {item.badge && (
                        <span className={`text-[10px] px-2 py-0.5 rounded-full font-bold ${item.badgeColor || 'bg-stone-200 dark:bg-emerald-900 text-stone-800 dark:text-stone-100'}`}>
                          {item.badge}
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>

            </nav>

            {/* Sidebar Bottom: Quick Actions & Log Out */}
            <div className="p-3 border-t border-stone-100 dark:border-emerald-900/40 space-y-1.5 text-xs">
              <Link
                href="/dashboard"
                className="w-full flex items-center gap-2 px-3 py-2 rounded-xl font-bold text-stone-700 dark:text-stone-300 hover:bg-stone-100 dark:hover:bg-emerald-950 transition-all"
              >
                <ArrowLeft className="w-4 h-4" />
                <span>Kembali ke Aplikasi PWA</span>
              </Link>

              <button
                type="button"
                onClick={handleLockAdmin}
                className="w-full flex items-center gap-2 px-3 py-2 rounded-xl font-bold text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/40 transition-all cursor-pointer"
              >
                <LogOut className="w-4 h-4" />
                <span>Kunci Panel Admin</span>
              </button>
            </div>

          </aside>

          {/* ======================= MAIN CONTENT CMS ======================= */}
          <div className="flex-1 flex flex-col min-w-0">
            
            {/* Topbar Header CMS */}
            <header className="sticky top-0 z-30 bg-white/90 dark:bg-[#08120d]/90 backdrop-blur-md border-b border-stone-200 dark:border-emerald-900/60 px-4 sm:px-6 py-3 flex items-center justify-between gap-3">
              
              <div className="flex items-center gap-3">
                {/* Mobile Hamburger Button */}
                <button
                  type="button"
                  onClick={() => setIsMobileSidebarOpen(true)}
                  className="p-2 rounded-xl border border-stone-200 dark:border-emerald-800 text-stone-700 dark:text-stone-200 lg:hidden cursor-pointer"
                  title="Buka Menu Sidebar"
                >
                  <Menu className="w-5 h-5" />
                </button>

                <div>
                  <div className="text-[10px] font-extrabold text-stone-500 dark:text-stone-400 uppercase tracking-wider flex items-center gap-1.5">
                    <span>Jalur Langit CMS</span>
                    <span>/</span>
                    <span className="text-emerald-700 dark:text-emerald-400 font-black">
                      {CMS_MENU_ITEMS.find(m => m.id === activeMenu)?.label || 'Dashboard'}
                    </span>
                  </div>
                  <h2 className="text-base sm:text-lg font-bold font-serif text-stone-900 dark:text-stone-100 leading-tight">
                    {activeMenu === 'overview' && 'Ringkasan Eksekutif & Statistik Penjualan'}
                    {activeMenu === 'presence' && 'Pemantau Real-Time Pengguna Aktif'}
                    {activeMenu === 'buyers' && 'Kelola Daftar Pembeli & Lisensi Lynk.id'}
                    {activeMenu === 'webhook' && 'Integrasi Webhook & Simulator Lynk.id'}
                    {activeMenu === 'add-buyer' && 'Tambah Akses Pembeli Cadangan'}
                    {activeMenu === 'roadmap' && 'Roadmap Fitur & Pengembangan Lab'}
                     {activeMenu === 'quotes' && 'Manajemen Nasehat, Doa & Kata Motivasi'}
                    {activeMenu === 'admin-auth' && 'Pengaturan Kredensial Login Admin (Email, Password & PIN)'}
                    {activeMenu === 'settings' && 'Pengaturan Keamanan & Backup Data'}
                    {activeMenu === 'all' && 'Semua Modul CMS Panel Admin'}
                  </h2>
                </div>
              </div>

              {/* Topbar Right Quick Actions */}
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setActiveMenu('admin-auth')}
                  className={`flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-bold transition-all cursor-pointer ${
                    activeMenu === 'admin-auth'
                      ? 'bg-amber-500 text-white shadow-xs'
                      : 'bg-amber-100 dark:bg-amber-950/70 border border-amber-400 dark:border-amber-600 text-amber-950 dark:text-amber-200 hover:bg-amber-200 shadow-xs'
                  }`}
                  title="Pengaturan Email, Password, & PIN Login Admin"
                >
                  <KeyRound className="w-3.5 h-3.5 text-amber-700 dark:text-amber-300 shrink-0" />
                  <span className="hidden sm:inline">Setting Login Admin</span>
                </button>

                <div className="hidden md:flex items-center gap-2 px-3 py-1.5 rounded-full bg-emerald-100 dark:bg-emerald-950/80 border border-emerald-400 dark:border-emerald-700 text-xs font-bold text-emerald-950 dark:text-emerald-300 shadow-xs">
                  <span className="w-2 h-2 rounded-full bg-emerald-600 animate-pulse" />
                  <span>Webhook Aktif</span>
                </div>

                <button
                  type="button"
                  onClick={() => {
                    loginAsAdmin();
                    router.push('/dashboard');
                  }}
                  className="px-3.5 py-1.5 rounded-xl bg-emerald-800 hover:bg-emerald-700 text-white text-xs font-bold transition-all flex items-center gap-1.5 shadow-xs cursor-pointer"
                >
                  <Sparkles className="w-3.5 h-3.5 text-amber-300" />
                  <span className="hidden sm:inline">Masuk VIP Owner</span>
                </button>

                <button
                  type="button"
                  onClick={handleLockAdmin}
                  className="px-2.5 sm:px-3 py-1.5 rounded-xl border border-rose-300 dark:border-rose-900/60 bg-rose-50 dark:bg-rose-950/40 text-rose-700 dark:text-rose-300 text-xs font-bold transition-all flex items-center gap-1.5 hover:bg-rose-100 dark:hover:bg-rose-900/40 cursor-pointer shadow-xs"
                  title="Kunci Panel Admin & Tutup Sesi"
                >
                  <LogOut className="w-3.5 h-3.5" />
                  <span className="hidden sm:inline">Kunci Panel</span>
                </button>
              </div>

            </header>

            {/* Main Scrollable View Area */}
            <main className="flex-1 p-4 sm:p-6 lg:p-8 space-y-6 max-w-6xl w-full mx-auto">
              
              {/* ================= SECTION: OVERVIEW (RINGKASAN & STATISTIK) ================= */}
              {(activeMenu === 'overview' || activeMenu === 'all') && (
                <section className="space-y-6 animate-fade-in">
                  
                  {/* Top Stat Cards (5 Kolom Lengkap) */}
                  <div className="grid grid-cols-2 sm:grid-cols-5 gap-3 sm:gap-4">
                    <div 
                      onClick={() => setActiveMenu('buyers')}
                      className="p-4 rounded-2xl bg-white dark:bg-emerald-950/40 border border-stone-200 dark:border-emerald-800/70 shadow-xs space-y-1 cursor-pointer hover:border-emerald-500 transition-all"
                    >
                      <span className="text-[11px] font-bold text-stone-500">Total Pembeli</span>
                      <div className="text-xl sm:text-2xl font-black text-stone-900 dark:text-stone-100">
                        {totalBuyers} <span className="text-xs font-normal text-stone-400">Akun</span>
                      </div>
                    </div>

                    <div 
                      onClick={() => setActiveMenu('presence')}
                      className="p-4 rounded-2xl bg-emerald-50 dark:bg-emerald-900/40 border border-emerald-300 dark:border-emerald-700 shadow-xs space-y-1 cursor-pointer hover:scale-[1.02] transition-all"
                    >
                      <div className="flex items-center justify-between text-[11px] font-bold text-emerald-700 dark:text-emerald-300">
                        <span className="flex items-center gap-1.5">
                          <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
                          User Aktif
                        </span>
                        <Activity className="w-3.5 h-3.5" />
                      </div>
                      <div className="text-xl sm:text-2xl font-black text-emerald-800 dark:text-emerald-200">
                        {onlineCount}{' '}
                        <span className="text-xs font-normal text-emerald-600 dark:text-emerald-400">
                          Online ({todayCount} Hari Ini)
                        </span>
                      </div>
                    </div>

                    <div className="p-4 rounded-2xl bg-white dark:bg-emerald-950/40 border border-stone-200 dark:border-emerald-800/70 shadow-xs space-y-1">
                      <span className="text-[11px] font-bold text-emerald-600 dark:text-emerald-400">Starter (Rp 49k)</span>
                      <div className="text-xl sm:text-2xl font-black text-emerald-800 dark:text-emerald-300">
                        {starterCount}
                      </div>
                    </div>

                    <div className="p-4 rounded-2xl bg-white dark:bg-emerald-950/40 border border-stone-200 dark:border-emerald-800/70 shadow-xs space-y-1">
                      <span className="text-[11px] font-bold text-amber-600 dark:text-amber-400">Ultimate (Rp 89k)</span>
                      <div className="text-xl sm:text-2xl font-black text-amber-800 dark:text-amber-300">
                        {ultimateCount}
                      </div>
                    </div>

                    <div className="p-4 rounded-2xl bg-white dark:bg-emerald-950/40 border border-stone-200 dark:border-emerald-800/70 shadow-xs space-y-1">
                      <span className="text-[11px] font-bold text-purple-600 dark:text-purple-400">VIP (Rp 149k)</span>
                      <div className="text-xl sm:text-2xl font-black text-purple-800 dark:text-purple-300">
                        {vipCount}
                      </div>
                    </div>
                  </div>

                  {/* Quick Actions Row */}
                  <div className="flex flex-wrap items-center justify-between gap-3 p-4 rounded-2xl bg-emerald-900/10 dark:bg-emerald-950/80 border border-emerald-300/60 dark:border-emerald-800">
                    <div className="flex items-center gap-2">
                      <ShieldCheck className="w-5 h-5 text-emerald-600 dark:text-emerald-400" />
                      <span className="text-xs font-bold text-stone-800 dark:text-stone-200">
                        Perkiraan Omset Lynk.id:{' '}
                        <span className="text-emerald-700 dark:text-emerald-300 font-black">
                          Rp {estimatedRevenue.toLocaleString('id-ID')}
                        </span>
                      </span>
                    </div>

                    <div className="flex gap-2">
                      <button
                        type="button"
                        onClick={handleExportData}
                        className="px-3 py-1.5 rounded-xl bg-white dark:bg-emerald-900 border border-stone-200 dark:border-emerald-700 text-stone-800 dark:text-stone-200 text-xs font-bold hover:bg-stone-50 transition-all flex items-center gap-1.5 shadow-xs cursor-pointer"
                      >
                        <Download className="w-3.5 h-3.5" />
                        <span>Ekspor JSON</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => setActiveMenu('webhook')}
                        className="px-3.5 py-1.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-stone-900 text-xs font-bold transition-all flex items-center gap-1.5 shadow-xs cursor-pointer"
                      >
                        <Zap className="w-3.5 h-3.5 text-stone-900" />
                        <span>Buka Simulator Webhook</span>
                      </button>
                    </div>
                  </div>

                  {/* CHART BAR INTERAKTIF JUMLAH PEMBELIAN PAKET */}
                  <PackageSalesBarChart
                    buyers={whitelist}
                    selectedTierFilter={selectedTierFilter}
                    onSelectTierFilter={handleSelectTierFilter}
                  />

                </section>
              )}

              {/* ================= SECTION: PRESENCE (USER AKTIF REAL-TIME) ================= */}
              {(activeMenu === 'presence' || activeMenu === 'all') && (
                <section className="space-y-6 animate-fade-in">
                  <div className="flex items-center justify-between">
                    <div>
                      <h3 className="text-base font-bold font-serif text-stone-900 dark:text-stone-100">
                        Live User Presence & Keaktifan Harian
                      </h3>
                      <p className="text-xs text-stone-500">
                        Pantau pembeli yang sedang membuka aplikasi dan pelacakan ritme ibadah istiqomah.
                      </p>
                    </div>

                    {activeMenu !== 'all' && (
                      <button
                        type="button"
                        onClick={() => setActiveMenu('buyers')}
                        className="text-xs font-bold text-emerald-600 dark:text-emerald-400 hover:underline"
                      >
                        Buka Daftar Lengkap Pembeli →
                      </button>
                    )}
                  </div>

                  {/* Hero Card Pemantau User Aktif */}
                  <ActiveUsersCard
                    buyers={whitelist}
                    activeFilter={activityFilter}
                    onSelectFilter={(f) => {
                      setActivityFilter(f);
                      setCurrentPage(1);
                    }}
                  />
                </section>
              )}

              {/* ================= SECTION: BUYERS (DAFTAR PEMBELI & LISENSI) ================= */}
              {(activeMenu === 'buyers' || activeMenu === 'all') && (
                <section className="space-y-4 animate-fade-in">
                  
                  {/* Buyer Whitelist Table Card */}
                  <div className="p-5 sm:p-6 rounded-3xl bg-white dark:bg-emerald-950/40 border border-stone-200/90 dark:border-emerald-800/70 shadow-sm space-y-4">
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                      <div className="flex items-center gap-2 flex-wrap">
                        <Users className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
                        <h3 className="text-sm font-bold text-stone-900 dark:text-stone-100">
                          Daftar Pembeli Terdaftar ({filteredBuyers.length})
                        </h3>

                        {/* Tombol Reset Daftar Hanya Owner */}
                        <button
                          type="button"
                          onClick={handleResetWhitelistToOwnerOnly}
                          className="px-2.5 py-1 rounded-xl bg-stone-100 hover:bg-stone-200 dark:bg-emerald-950 dark:hover:bg-emerald-900 text-stone-700 dark:text-stone-200 border border-stone-300 dark:border-emerald-800 text-xs font-bold transition-all flex items-center gap-1.5 cursor-pointer shadow-xs"
                          title="Reset daftar pembeli agar hanya tersisa akun Owner sebagai Superuser"
                        >
                          <RefreshCw className="w-3 h-3 text-emerald-700 dark:text-emerald-400" />
                          <span>Reset Hanya Owner</span>
                        </button>

                        {/* Tombol Sinkronkan Data Server / Lynk.id */}
                        <button
                          type="button"
                          onClick={syncBuyersFromServer}
                          disabled={isSyncingServer}
                          className="px-2.5 py-1 rounded-xl bg-emerald-50 hover:bg-emerald-100 dark:bg-emerald-950/80 dark:hover:bg-emerald-900 text-emerald-700 dark:text-emerald-300 border border-emerald-300 dark:border-emerald-800 text-xs font-bold transition-all flex items-center gap-1.5 cursor-pointer shadow-xs disabled:opacity-50"
                          title="Tarik data pembeli terbaru dari webhook Lynk.id & server cloud"
                        >
                          <RefreshCw className={`w-3 h-3 text-emerald-600 dark:text-emerald-400 ${isSyncingServer ? 'animate-spin' : ''}`} />
                          <span>{isSyncingServer ? 'Menyinkronkan...' : 'Sinkronkan Data Server'}</span>
                          {lastSyncTime && <span className="text-[10px] font-normal opacity-75">({lastSyncTime})</span>}
                        </button>

                        {selectedTierFilter !== 'all' && (
                          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-amber-100 dark:bg-amber-950 text-amber-950 dark:text-amber-200 border border-amber-300 dark:border-amber-800">
                            <span>Filter: {TIER_CONFIG[selectedTierFilter].name}</span>
                            <button
                              type="button"
                              onClick={() => handleSelectTierFilter('all')}
                              className="hover:text-rose-600 font-black ml-0.5 cursor-pointer"
                            >
                              ✕
                            </button>
                          </span>
                        )}
                        {activityFilter !== 'all' && (
                          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-emerald-100 dark:bg-emerald-950 text-emerald-950 dark:text-emerald-200 border border-emerald-300 dark:border-emerald-800">
                            <span>Status: {activityFilter === 'online' ? '🟢 Online Sekarang' : '📅 Aktif Hari Ini'}</span>
                            <button
                              type="button"
                              onClick={() => {
                                setActivityFilter('all');
                                setCurrentPage(1);
                              }}
                              className="hover:text-rose-600 font-black ml-0.5 cursor-pointer"
                            >
                              ✕
                            </button>
                          </span>
                        )}
                      </div>

                      <div className="relative w-full sm:w-64">
                        <Search className="w-3.5 h-3.5 text-stone-500 absolute left-3 top-2.5" />
                        <input
                          type="text"
                          value={searchQuery}
                          onChange={(e) => handleSearchChange(e.target.value)}
                          placeholder="Cari email, nama, order ID..."
                          className="w-full pl-8 pr-3 py-1.5 rounded-xl bg-stone-50 dark:bg-emerald-900/30 border border-stone-300 dark:border-emerald-800 text-xs text-stone-900 dark:text-stone-100 placeholder:text-stone-500 focus:outline-none focus:ring-1 focus:ring-emerald-500"
                        />
                      </div>
                    </div>

                    {/* Table */}
                    <div className="overflow-x-auto">
                      <table className="w-full text-left text-xs">
                        <thead>
                          <tr className="border-b border-stone-200 dark:border-emerald-900/60 text-stone-700 dark:text-emerald-400 font-extrabold uppercase text-[11px] tracking-wider">
                            <th className="py-2.5 px-3">Pembeli</th>
                            <th className="py-2.5 px-3">Aktivitas Terakhir</th>
                            <th className="py-2.5 px-3">Paket Lisensi</th>
                            <th className="py-2.5 px-3">Order ID</th>
                            <th className="py-2.5 px-3 text-right">Aksi</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-stone-100 dark:divide-emerald-900/40">
                          {paginatedBuyers.length === 0 ? (
                            <tr>
                              <td colSpan={5} className="py-8 text-center text-stone-400 italic">
                                Tidak ada pembeli yang sesuai dengan kriteria pencarian atau filter yang dipilih.
                              </td>
                            </tr>
                          ) : (
                            paginatedBuyers.map((buyer) => {
                              const activity = formatLastActive(buyer.lastActiveAt, referenceTime);
                              return (
                                <tr key={buyer.email} className="hover:bg-stone-50/60 dark:hover:bg-emerald-900/20 transition-colors">
                                  <td className="py-3 px-3">
                                    <div className="font-bold text-stone-900 dark:text-stone-100">
                                      {buyer.name}
                                    </div>
                                    <div className="text-[11px] text-stone-600 dark:text-stone-300 font-mono font-medium">
                                      {buyer.email}
                                    </div>
                                  </td>
                                  <td className="py-3 px-3">
                                    {activity.status === 'online' ? (
                                      <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-emerald-100 dark:bg-emerald-950/80 text-emerald-900 dark:text-emerald-300 border border-emerald-400 dark:border-emerald-700 shadow-xs">
                                        <span className="w-1.5 h-1.5 rounded-full bg-emerald-600 animate-pulse" />
                                        Online Sekarang
                                      </span>
                                    ) : activity.status === 'today' ? (
                                      <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-100 dark:bg-amber-950/80 text-amber-950 dark:text-amber-300 border border-amber-300 dark:border-amber-800">
                                        <Clock className="w-2.5 h-2.5 text-amber-600 dark:text-amber-400" />
                                        {activity.label}
                                      </span>
                                    ) : (
                                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-stone-100 dark:bg-stone-800/80 text-stone-700 dark:text-stone-200 border border-stone-300 dark:border-stone-700 shadow-xs">
                                        {activity.label}
                                      </span>
                                    )}
                                  </td>
                                  <td className="py-3 px-3">
                                    <select
                                      value={buyer.tier}
                                      onChange={(e) => handleUpdateBuyerTier(buyer.email, e.target.value as UserTier)}
                                      className="px-2 py-1 rounded-lg border text-xs font-bold bg-stone-50 dark:bg-emerald-950 border-stone-300 dark:border-emerald-700 text-stone-900 dark:text-stone-100 shadow-xs focus:ring-1 focus:ring-emerald-500"
                                    >
                                      <option value="starter">Starter (Rp 49k)</option>
                                      <option value="ultimate">Ultimate (Rp 89k)</option>
                                      <option value="vip">VIP (Rp 149k)</option>
                                    </select>
                                  </td>
                                  <td className="py-3 px-3 font-mono text-[11px] text-stone-700 dark:text-stone-300 font-semibold">
                                    {buyer.orderId}
                                  </td>
                                  <td className="py-3 px-3 text-right">
                                    <button
                                      type="button"
                                      onClick={() => handleDeleteBuyer(buyer.email)}
                                      className="p-1.5 text-stone-400 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/50 rounded-lg transition-colors cursor-pointer"
                                      title="Cabut Akses"
                                    >
                                      <Trash2 className="w-4 h-4" />
                                    </button>
                                  </td>
                                </tr>
                              );
                            })
                          )}
                        </tbody>
                      </table>
                    </div>

                    {/* Pagination Controls */}
                    <div className="pt-4 border-t border-stone-100 dark:border-emerald-900/40 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs">
                      
                      {/* Left: Range Info & Page Size Selector */}
                      <div className="flex items-center gap-3 flex-wrap">
                        <span className="text-stone-700 dark:text-stone-300 font-medium">
                          {totalItems > 0 ? (
                            <>Menampilkan <b>{startIndex + 1} - {endIndex}</b> dari <b>{totalItems}</b> pembeli</>
                          ) : (
                            '0 pembeli ditemukan'
                          )}
                        </span>

                        <div className="flex items-center gap-1.5 text-stone-700 dark:text-stone-300">
                          <span className="text-stone-500 dark:text-stone-400 font-medium">| Per halaman:</span>
                          <select
                            value={pageSize}
                            onChange={(e) => {
                              setPageSize(Number(e.target.value));
                              setCurrentPage(1);
                            }}
                            className="px-2 py-1 rounded-lg bg-stone-50 dark:bg-emerald-900/40 border border-stone-200 dark:border-emerald-800 text-xs font-bold text-stone-800 dark:text-stone-200 focus:outline-none focus:ring-1 focus:ring-emerald-500 cursor-pointer"
                          >
                            <option value={10}>10</option>
                            <option value={20}>20</option>
                            <option value={50}>50</option>
                            <option value={100}>100</option>
                          </select>
                        </div>
                      </div>

                      {/* Right: Page Navigation Buttons */}
                      {totalPages > 1 && (
                        <div className="flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => setCurrentPage(1)}
                            disabled={safeCurrentPage === 1}
                            className="p-1.5 rounded-lg border border-stone-200 dark:border-emerald-800 bg-white dark:bg-emerald-950 text-stone-600 dark:text-stone-300 hover:bg-stone-50 disabled:opacity-30 disabled:pointer-events-none transition-all cursor-pointer"
                            title="Halaman Pertama"
                          >
                            <ChevronsLeft className="w-4 h-4" />
                          </button>

                          <button
                            type="button"
                            onClick={() => setCurrentPage((p) => Math.max(p - 1, 1))}
                            disabled={safeCurrentPage === 1}
                            className="p-1.5 rounded-lg border border-stone-200 dark:border-emerald-800 bg-white dark:bg-emerald-950 text-stone-600 dark:text-stone-300 hover:bg-stone-50 disabled:opacity-30 disabled:pointer-events-none transition-all cursor-pointer"
                            title="Halaman Sebelumnya"
                          >
                            <ChevronLeft className="w-4 h-4" />
                          </button>

                          <div className="flex items-center gap-1 px-1">
                            {Array.from({ length: totalPages }, (_, i) => i + 1)
                              .filter((p) => {
                                if (totalPages <= 7) return true;
                                return (
                                  p === 1 ||
                                  p === totalPages ||
                                  Math.abs(p - safeCurrentPage) <= 1
                                );
                              })
                              .map((p, idx, arr) => {
                                const prevPage = arr[idx - 1];
                                const hasGap = prevPage && p - prevPage > 1;

                                return (
                                  <React.Fragment key={p}>
                                    {hasGap && (
                                      <span className="px-1 text-stone-400 select-none">...</span>
                                    )}
                                    <button
                                      type="button"
                                      onClick={() => setCurrentPage(p)}
                                      className={`min-w-7 h-7 px-2 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                                        safeCurrentPage === p
                                          ? 'bg-emerald-800 text-white shadow-xs'
                                          : 'border border-stone-200 dark:border-emerald-800 bg-white dark:bg-emerald-950 text-stone-700 dark:text-stone-300 hover:bg-stone-50'
                                      }`}
                                    >
                                      {p}
                                    </button>
                                  </React.Fragment>
                                );
                              })}
                          </div>

                          <button
                            type="button"
                            onClick={() => setCurrentPage((p) => Math.min(p + 1, totalPages))}
                            disabled={safeCurrentPage === totalPages}
                            className="p-1.5 rounded-lg border border-stone-200 dark:border-emerald-800 bg-white dark:bg-emerald-950 text-stone-600 dark:text-stone-300 hover:bg-stone-50 disabled:opacity-30 disabled:pointer-events-none transition-all cursor-pointer"
                            title="Halaman Berikutnya"
                          >
                            <ChevronRight className="w-4 h-4" />
                          </button>

                          <button
                            type="button"
                            onClick={() => setCurrentPage(totalPages)}
                            disabled={safeCurrentPage === totalPages}
                            className="p-1.5 rounded-lg border border-stone-200 dark:border-emerald-800 bg-white dark:bg-emerald-950 text-stone-600 dark:text-stone-300 hover:bg-stone-50 disabled:opacity-30 disabled:pointer-events-none transition-all cursor-pointer"
                            title="Halaman Terakhir"
                          >
                            <ChevronsRight className="w-4 h-4" />
                          </button>
                        </div>
                      )}

                    </div>

                  </div>

                </section>
              )}

              {/* ================= SECTION: WEBHOOK LYNK.ID & OTOMASI ================= */}
              {(activeMenu === 'webhook' || activeMenu === 'all') && (
                <section className="space-y-4 animate-fade-in">
                  
                  {/* Kotak Integrasi Webhook Lynk.id Otomatis */}
                  <div className="p-5 sm:p-6 rounded-3xl bg-gradient-to-br from-emerald-900/90 via-teal-900 to-emerald-950 text-white shadow-xl border border-amber-300/40 space-y-4">
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                      <div className="space-y-1">
                        <div className="inline-flex items-center gap-1.5 px-3 py-0.5 rounded-full bg-emerald-500/20 text-emerald-300 border border-emerald-400/40 text-[10px] font-black uppercase tracking-wider">
                          <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
                          <span>Sistem Otomatis Lynk.id Aktif</span>
                        </div>
                        <h3 className="text-base sm:text-lg font-bold font-serif text-amber-200">
                          URL Webhook Lynk.id (Integrasi 100% Otomatis)
                        </h3>
                        <p className="text-xs text-emerald-100/80 max-w-xl leading-relaxed">
                          Tempelkan URL ini di <b>Dashboard Lynk.id ➔ Pengaturan ➔ Webhook</b>. Setiap kali pembeli membayar paket di Lynk.id, webhook ini akan langsung memberikan akses secara otomatis tanpa perlu input manual!
                        </p>
                      </div>

                      <button
                        type="button"
                        onClick={handleCopyWebhook}
                        className="px-4 py-2.5 rounded-2xl bg-amber-400 hover:bg-amber-300 text-stone-900 font-extrabold text-xs shadow-md transition-all active:scale-95 flex items-center justify-center gap-2 shrink-0 cursor-pointer"
                      >
                        {copiedWebhook ? <Check className="w-4 h-4 text-emerald-900" /> : <Copy className="w-4 h-4" />}
                        <span>{copiedWebhook ? 'Tersalin ke Clipboard!' : 'Salin URL Webhook'}</span>
                      </button>
                    </div>

                    {/* URL Display */}
                    <div className="p-3 rounded-2xl bg-black/40 border border-emerald-700/60 font-mono text-xs text-amber-300 break-all select-all flex items-center justify-between">
                      <span>{webhookEndpointUrl}</span>
                    </div>

                    {/* Simulator Webhook Lynk.id */}
                    <div className="pt-3 border-t border-emerald-800/80 space-y-2">
                      <div className="flex items-center gap-2">
                        <Zap className="w-4 h-4 text-amber-300" />
                        <span className="text-xs font-bold text-amber-200 uppercase tracking-wider">
                          Uji Coba Alur Diagram: Simulasi Pembelian Lynk.id Seketika
                        </span>
                      </div>
                      <p className="text-[11px] text-stone-300">
                        Klik tombol di bawah untuk menyimulasikan pembeli yang checkout di Lynk.id. Server otomatis memproses dan mencatatnya ke whitelist:
                      </p>

                      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5 pt-1">
                        <button
                          type="button"
                          onClick={() => handleSimulateWebhook('starter')}
                          disabled={isSimulating}
                          className="p-2.5 rounded-xl bg-emerald-800/90 hover:bg-emerald-700 border border-emerald-600/70 text-xs font-bold text-white transition-all active:scale-95 flex items-center justify-center gap-2 shadow-xs disabled:opacity-50 cursor-pointer"
                        >
                          <span>🧪 Tes Beli Starter (49k)</span>
                        </button>

                        <button
                          type="button"
                          onClick={() => handleSimulateWebhook('ultimate')}
                          disabled={isSimulating}
                          className="p-2.5 rounded-xl bg-amber-600 hover:bg-amber-500 border border-amber-400/70 text-xs font-bold text-white transition-all active:scale-95 flex items-center justify-center gap-2 shadow-xs disabled:opacity-50 cursor-pointer"
                        >
                          <span>🧪 Tes Beli Ultimate (89k)</span>
                        </button>

                        <button
                          type="button"
                          onClick={() => handleSimulateWebhook('vip')}
                          disabled={isSimulating}
                          className="p-2.5 rounded-xl bg-purple-700 hover:bg-purple-600 border border-purple-400/70 text-xs font-bold text-white transition-all active:scale-95 flex items-center justify-center gap-2 shadow-xs disabled:opacity-50 cursor-pointer"
                        >
                          <span>🧪 Tes Beli VIP (149k)</span>
                        </button>

                        <button
                          type="button"
                          onClick={handleSimulateUpgrade}
                          disabled={isSimulating}
                          className="p-2.5 rounded-xl bg-gradient-to-r from-amber-500 to-amber-600 hover:from-amber-600 hover:to-amber-700 border border-amber-300 text-xs font-bold text-stone-900 transition-all active:scale-95 flex items-center justify-center gap-2 shadow-xs disabled:opacity-50 cursor-pointer"
                          title="Simulasikan pembeli starter yang meng-upgrade paketnya ke VIP di Lynk.id"
                        >
                          <span>🚀 Tes Upgrade ke VIP</span>
                        </button>
                      </div>
                    </div>

                    {/* Panduan Konfigurasi Tautan Akses Lynk.id (Solusi Universal Cerdas: 1 Link untuk Semua Paket) */}
                    <div className="p-5 rounded-2xl bg-white dark:bg-emerald-950/60 border border-stone-200 dark:border-emerald-800 space-y-3 text-stone-900 dark:text-stone-100">
                      <div className="flex items-center gap-2">
                        <Smartphone className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
                        <h4 className="text-xs font-bold uppercase tracking-wider text-emerald-800 dark:text-emerald-300">
                          Panduan Tautan Akses Produk Lynk.id (Solusi Cerdas: 1 Link Universal untuk Semua Paket)
                        </h4>
                      </div>
                      <p className="text-xs text-stone-600 dark:text-stone-300 leading-relaxed">
                        Anda tidak perlu repot membedakan link! Cukup gunakan <b>1 Tautan Universal</b> ini pada SEMUA paket di Lynk.id (Paket Starter, Full Bundling, maupun VIP):
                      </p>
                      
                      {/* Universal Link Box */}
                      <div className="p-3.5 rounded-xl bg-gradient-to-r from-emerald-50 to-teal-50 dark:from-emerald-900/40 dark:to-teal-900/30 border-2 border-emerald-500/50 space-y-2">
                        <div className="flex items-center justify-between">
                          <span className="font-extrabold text-xs text-emerald-900 dark:text-emerald-200">
                            🌟 Tautan Akses Universal (Tempelkan pada Semua 3 Paket di Lynk.id):
                          </span>
                          <span className="px-2 py-0.5 rounded-full text-[10px] font-black bg-emerald-600 text-white uppercase">
                            Universal Cerdas
                          </span>
                        </div>
                        <div className="p-2.5 rounded-lg bg-black/10 dark:bg-black/60 font-mono text-xs text-emerald-800 dark:text-emerald-300 break-all select-all font-bold">
                          {universalLoginUrl}
                        </div>
                      </div>

                      {/* Penjelasan Cara Kerja Cerdas Sistem */}
                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs pt-1">
                        <div className="p-3 rounded-xl bg-stone-50 dark:bg-emerald-900/20 border border-stone-200 dark:border-emerald-800 space-y-1">
                          <span className="font-bold text-stone-800 dark:text-stone-200 block">
                            👤 1. Pembeli Baru Pertama Kali
                          </span>
                          <p className="text-[11px] text-stone-500 leading-relaxed">
                            Membeli Starter/Bundling/VIP ➔ Buka link ➔ Muncul banner <b>&quot;Pasang ke Layar HP&quot;</b> + form login. Bisa langsung pasang PWA dan login.
                          </p>
                        </div>

                        <div className="p-3 rounded-xl bg-stone-50 dark:bg-emerald-900/20 border border-stone-200 dark:border-emerald-800 space-y-1">
                          <span className="font-bold text-stone-800 dark:text-stone-200 block">
                            🚀 2. Pengguna yang Mau Upgrade
                          </span>
                          <p className="text-[11px] text-stone-500 leading-relaxed">
                            Sudah login di HP ➔ Beli upgrade di Lynk.id ➔ Link otomatis langsung meluncur ke <b>Dashboard</b> &amp; membuka fitur baru tanpa download ulang!
                          </p>
                        </div>

                        <div className="p-3 rounded-xl bg-stone-50 dark:bg-emerald-900/20 border border-stone-200 dark:border-emerald-800 space-y-1">
                          <span className="font-bold text-stone-800 dark:text-stone-200 block">
                            📱 3. Dibuka dari Ikon Layar HP
                          </span>
                          <p className="text-[11px] text-stone-500 leading-relaxed">
                            Mode PWA Standalone otomatis mendeteksi aplikasi sudah terpasang. Banner install <b>otomatis tersembunyi</b> secara bersih.
                          </p>
                        </div>
                      </div>
                    </div>
                  </div>

                </section>
              )}

              {/* ================= SECTION: ADD BUYER MANUAL (INPUT CADANGAN) ================= */}
              {(activeMenu === 'add-buyer' || activeMenu === 'all') && (
                <section className="space-y-4 animate-fade-in">
                  <div className="p-5 sm:p-6 rounded-3xl bg-white dark:bg-emerald-950/40 border border-stone-200/90 dark:border-emerald-800/70 shadow-sm space-y-4">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-2">
                        <UserPlus className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
                        <h3 className="text-sm font-bold text-stone-900 dark:text-stone-100">
                          Input Manual Cadangan (Backup Darurat)
                        </h3>
                      </div>
                      <span className="text-[10px] text-stone-400">
                        Gunakan hanya jika pembeli salah ketik email di Lynk.id
                      </span>
                    </div>

                    <form onSubmit={handleAddBuyer} className="grid grid-cols-1 sm:grid-cols-4 gap-3">
                      <div>
                        <label className="text-[10px] font-bold text-stone-500 uppercase">Email Pembeli Lynk.id</label>
                        <input
                          type="email"
                          required
                          value={newEmail}
                          onChange={(e) => setNewEmail(e.target.value)}
                          placeholder="nama.pembeli@gmail.com"
                          className="w-full mt-1 px-3 py-2 rounded-xl bg-stone-50 dark:bg-emerald-900/30 border border-stone-200 dark:border-emerald-800 text-xs text-stone-900 dark:text-stone-100"
                        />
                      </div>

                      <div>
                        <label className="text-[10px] font-bold text-stone-500 uppercase">Nama Pembeli</label>
                        <input
                          type="text"
                          required
                          value={newName}
                          onChange={(e) => setNewName(e.target.value)}
                          placeholder="Fulan / Fulanah"
                          className="w-full mt-1 px-3 py-2 rounded-xl bg-stone-50 dark:bg-emerald-900/30 border border-stone-200 dark:border-emerald-800 text-xs text-stone-900 dark:text-stone-100"
                        />
                      </div>

                      <div>
                        <label className="text-[10px] font-bold text-stone-500 uppercase">Paket / Tier Lisensi</label>
                        <select
                          value={newTier}
                          onChange={(e) => setNewTier(e.target.value as UserTier)}
                          className="w-full mt-1 px-3 py-2 rounded-xl bg-stone-50 dark:bg-emerald-900/30 border border-stone-200 dark:border-emerald-800 text-xs text-stone-900 dark:text-stone-100"
                        >
                          <option value="starter">Starter (Rp 49.000)</option>
                          <option value="ultimate">Ultimate Full Bundling (Rp 89.000)</option>
                          <option value="vip">VIP Ultimate + Lab (Rp 149.000)</option>
                        </select>
                      </div>

                      <div className="flex items-end">
                        <button
                          type="submit"
                          className="w-full py-2.5 px-4 rounded-xl bg-emerald-800 hover:bg-emerald-700 text-white font-bold text-xs transition-all active:scale-95 shadow-xs flex items-center justify-center gap-1.5 cursor-pointer"
                        >
                          <UserPlus className="w-3.5 h-3.5" />
                          <span>Beri Akses Pembeli</span>
                        </button>
                      </div>
                    </form>
                  </div>
                </section>
              )}

              {/* ================= SECTION: ROADMAP & LAB FITUR (FULL CRUD & ASPIRASI) ================= */}
              {(activeMenu === 'roadmap' || activeMenu === 'all') && (
                <section className="space-y-4 animate-fade-in">
                  
                  {/* Alert Notifikasi Sukses Roadmap */}
                  {roadmapSuccessMessage && (
                    <div className="p-3.5 rounded-2xl bg-emerald-100 dark:bg-emerald-900/60 border border-emerald-300 dark:border-emerald-700 text-emerald-900 dark:text-emerald-100 text-xs font-bold flex items-center gap-2.5 animate-fade-in shadow-xs">
                      <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
                      <span>{roadmapSuccessMessage}</span>
                    </div>
                  )}

                  <div className="p-5 sm:p-6 rounded-3xl bg-white dark:bg-emerald-950/40 border border-stone-200/90 dark:border-emerald-800/70 shadow-sm space-y-6">
                    {/* Header Modul */}
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-stone-100 dark:border-emerald-900/40">
                      <div className="space-y-1">
                        <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-purple-100 dark:bg-purple-950 text-purple-700 dark:text-purple-300 border border-purple-300 text-[10px] font-bold uppercase">
                          <Map className="w-3 h-3" />
                          <span>Jalur Langit Lab • Manajemen Inovasi CMS</span>
                        </div>
                        <h3 className="text-base sm:text-lg font-bold font-serif text-stone-900 dark:text-stone-100">
                          Roadmap Inovasi, Fitur Mendatang &amp; Aspirasi User
                        </h3>
                        <p className="text-xs text-stone-500 dark:text-stone-400">
                          Tambah ide baru, atur progres pengerjaan, ubah status rilis, dan pantau voting pengguna secara real-time.
                        </p>
                      </div>

                      <div className="flex items-center flex-wrap gap-2">
                        <button
                          type="button"
                          onClick={handleOpenAddRoadmap}
                          className="px-3.5 py-2 rounded-xl bg-gradient-to-r from-emerald-800 to-teal-700 hover:from-emerald-700 hover:to-teal-600 active:scale-95 text-white text-xs font-bold shadow-sm transition-all flex items-center gap-1.5 cursor-pointer"
                        >
                          <Plus className="w-4 h-4" />
                          <span>+ Tambah Inovasi</span>
                        </button>

                        {/* Tombol Inspirasi Inovasi AI */}
                        <button
                          type="button"
                          onClick={() => handleOpenAIInspirationModal()}
                          className="px-3.5 py-2 rounded-xl bg-gradient-to-r from-amber-500 via-amber-600 to-emerald-700 hover:from-amber-400 hover:to-emerald-600 active:scale-95 text-white text-xs font-bold shadow-md transition-all flex items-center gap-1.5 cursor-pointer"
                          title="Dapatkan inspirasi ide fitur baru dengan bantuan AI"
                        >
                          <Sparkles className="w-4 h-4 text-amber-200" />
                          <span>Inspirasi Inovasi AI</span>
                        </button>

                        <button
                          type="button"
                          onClick={handleResetRoadmapToDefault}
                          className="px-3 py-2 rounded-xl border border-stone-200 dark:border-emerald-800 hover:bg-stone-100 dark:hover:bg-emerald-900/50 text-stone-600 dark:text-stone-300 text-xs font-bold transition-all flex items-center gap-1.5 cursor-pointer"
                          title="Reset ke 5 fitur default bawaan"
                        >
                          <RefreshCw className="w-3.5 h-3.5" />
                          <span>Reset Default</span>
                        </button>

                        <Link
                          href="/roadmap"
                          target="_blank"
                          className="px-3 py-2 rounded-xl bg-purple-50 dark:bg-purple-950/60 hover:bg-purple-100 text-purple-700 dark:text-purple-300 border border-purple-200 dark:border-purple-800 text-xs font-bold transition-all flex items-center gap-1.5"
                        >
                          <span>Halaman Publik</span>
                          <ExternalLink className="w-3.5 h-3.5" />
                        </Link>
                      </div>
                    </div>

                    {/* Metrik Mini Roadmap */}
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                      <div className="p-3.5 rounded-2xl bg-stone-50 dark:bg-emerald-900/30 border border-stone-200/80 dark:border-emerald-800/60 space-y-1">
                        <span className="text-[10px] font-bold text-stone-500 uppercase tracking-wider">Total Inovasi</span>
                        <div className="text-lg sm:text-xl font-black text-stone-900 dark:text-stone-100 font-serif">
                          {roadmapFeatures ? roadmapFeatures.length : 0} <span className="text-xs font-normal text-stone-500">Fitur</span>
                        </div>
                      </div>

                      <div className="p-3.5 rounded-2xl bg-emerald-50/70 dark:bg-emerald-950/40 border border-emerald-200/80 dark:border-emerald-800/60 space-y-1">
                        <span className="text-[10px] font-bold text-emerald-800 dark:text-emerald-300 uppercase tracking-wider">Tampil di Dashboard</span>
                        <div className="text-lg sm:text-xl font-black text-emerald-700 dark:text-emerald-300 font-serif">
                          {roadmapFeatures ? roadmapFeatures.filter(f => !f.isDraft).length : 0} <span className="text-xs font-normal text-emerald-600">Tayang</span>
                        </div>
                      </div>

                      <div className="p-3.5 rounded-2xl bg-amber-50/70 dark:bg-amber-950/40 border border-amber-200/80 dark:border-amber-800/60 space-y-1">
                        <span className="text-[10px] font-bold text-amber-800 dark:text-amber-300 uppercase tracking-wider">Mode Draf (Tersembunyi)</span>
                        <div className="text-lg sm:text-xl font-black text-amber-700 dark:text-amber-300 font-serif">
                          {roadmapFeatures ? roadmapFeatures.filter(f => f.isDraft).length : 0} <span className="text-xs font-normal text-amber-600">Draf</span>
                        </div>
                      </div>

                      <div className="p-3.5 rounded-2xl bg-rose-50/70 dark:bg-rose-950/40 border border-rose-200/80 dark:border-rose-800/60 space-y-1">
                        <span className="text-[10px] font-bold text-rose-800 dark:text-rose-300 uppercase tracking-wider">Aspirasi Pengguna</span>
                        <div className="text-lg sm:text-xl font-black text-rose-700 dark:text-rose-300 font-serif">
                          {userFeatureRequests ? userFeatureRequests.length : 0} <span className="text-xs font-normal text-rose-600">Request</span>
                        </div>
                      </div>
                    </div>

                    {/* Daftar Kartu Roadmap Aktif & Filter Draf/Publik */}
                    <div className="space-y-3">
                      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
                        {/* Tab Filter: Semua, Tayang di Dashboard, Mode Draf */}
                        <div className="flex flex-wrap items-center gap-1.5 p-1 rounded-xl bg-stone-100 dark:bg-emerald-950/60 border border-stone-200/80 dark:border-emerald-800/60">
                          <button
                            type="button"
                            onClick={() => setRoadmapFilterTab('all')}
                            className={`px-3 py-1 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                              roadmapFilterTab === 'all'
                                ? 'bg-white dark:bg-emerald-900 text-stone-900 dark:text-white shadow-xs'
                                : 'text-stone-600 dark:text-stone-400 hover:text-stone-900 dark:hover:text-white'
                            }`}
                          >
                            Semua ({roadmapFeatures?.length || 0})
                          </button>
                          <button
                            type="button"
                            onClick={() => setRoadmapFilterTab('published')}
                            className={`px-3 py-1 rounded-lg text-xs font-bold transition-all cursor-pointer flex items-center gap-1.5 ${
                              roadmapFilterTab === 'published'
                                ? 'bg-emerald-700 text-white shadow-xs'
                                : 'text-emerald-700 dark:text-emerald-400 hover:bg-emerald-100/50 dark:hover:bg-emerald-900/40'
                            }`}
                          >
                            <Eye className="w-3.5 h-3.5" />
                            <span>Tampil di Dashboard ({roadmapFeatures ? roadmapFeatures.filter(f => !f.isDraft).length : 0})</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => setRoadmapFilterTab('draft')}
                            className={`px-3 py-1 rounded-lg text-xs font-bold transition-all cursor-pointer flex items-center gap-1.5 ${
                              roadmapFilterTab === 'draft'
                                ? 'bg-amber-600 text-white shadow-xs'
                                : 'text-amber-700 dark:text-amber-400 hover:bg-amber-100/50 dark:hover:bg-amber-900/40'
                            }`}
                          >
                            <EyeOff className="w-3.5 h-3.5" />
                            <span>Mode Draf ({roadmapFeatures ? roadmapFeatures.filter(f => f.isDraft).length : 0})</span>
                          </button>
                        </div>

                        {/* Tombol Reset Seluruh Suara Vote ke 0 */}
                        <button
                          type="button"
                          onClick={handleResetAllVotes}
                          className="px-2.5 py-1 rounded-xl bg-rose-50 hover:bg-rose-100 dark:bg-rose-950/40 text-rose-700 dark:text-rose-300 border border-rose-200 dark:border-rose-800 text-xs font-bold transition-all flex items-center gap-1.5 cursor-pointer shadow-xs self-start sm:self-auto"
                          title="Reset perolehan suara vote ke 0 agar di-vote murni oleh user real"
                        >
                          <RefreshCw className="w-3 h-3 text-rose-600 dark:text-rose-400" />
                          <span>Reset Suara Vote (0)</span>
                        </button>
                      </div>

                      {/* Info Helper Singkat */}
                      <div className="flex items-center gap-1.5 text-[11px] text-stone-500 dark:text-stone-400 px-1">
                        <Sparkles className="w-3.5 h-3.5 text-amber-500 shrink-0" />
                        <span>
                          Fitur bertanda <b>🟢 Tampil di Dashboard</b> langsung muncul di Beranda PWA &amp; halaman /roadmap. Fitur bertanda <b>📁 Mode Draf</b> tersimpan aman di panel admin tanpa terlihat oleh pengguna.
                        </span>
                      </div>

                      {/* Indikator Status Cloud Persistence Server */}
                      {roadmapStorageMode === 'kv' || roadmapStorageMode === 'supabase' ? (
                        <div className="px-3.5 py-2 rounded-2xl bg-emerald-50 dark:bg-emerald-950/50 border border-emerald-200 dark:border-emerald-800/70 flex items-center gap-2 text-[11px] text-emerald-800 dark:text-emerald-200 font-semibold">
                          <Check className="w-4 h-4 text-emerald-600 shrink-0" />
                          <span>
                            Cloud Database Permanen Aktif ({roadmapStorageMode === 'kv' ? 'Upstash Redis / Vercel KV' : 'Supabase'}). Perubahan Mode Draf &amp; Fitur tersimpan abadi ke seluruh pengguna.
                          </span>
                        </div>
                      ) : roadmapStorageMode === 'ephemeral' ? (
                        <div className="px-3.5 py-2.5 rounded-2xl bg-amber-50/90 dark:bg-amber-950/40 border border-amber-300/80 dark:border-amber-800/60 flex items-start gap-2.5 text-[11px] text-amber-900 dark:text-amber-200">
                          <AlertCircle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
                          <div className="space-y-0.5">
                            <p className="font-bold">
                              Server masih memakai Memori Sementara Vercel (Cold-Start ±5-15 menit)
                            </p>
                            <p className="text-[10.5px] text-amber-800/90 dark:text-amber-300/90 leading-relaxed">
                              Di Panel Admin ini draf Anda tetap terjaga, namun agar Mode Draf &amp; Pembeli Lynk.id permanen selamanya di HP user saat server Vercel restart, hubungkan <b>Upstash Redis / Vercel KV (Gratis Rp 0)</b> di Vercel Dashboard → Storage.
                            </p>
                          </div>
                        </div>
                      ) : null}

                      {/* Grid Kartu Inovasi */}
                      {(() => {
                        const filteredFeatures = (roadmapFeatures || []).filter((f) => {
                          if (roadmapFilterTab === 'published') return !f.isDraft;
                          if (roadmapFilterTab === 'draft') return !!f.isDraft;
                          return true;
                        });

                        if (filteredFeatures.length === 0) {
                          return (
                            <div className="p-8 text-center rounded-2xl bg-stone-50 dark:bg-emerald-950/30 border border-dashed border-stone-300 dark:border-emerald-800 space-y-2">
                              <p className="text-xs font-bold text-stone-600 dark:text-stone-300">
                                {roadmapFilterTab === 'draft'
                                  ? 'Tidak ada inovasi dalam Mode Draf saat ini.'
                                  : roadmapFilterTab === 'published'
                                  ? 'Tidak ada inovasi yang sedang ditampilkan di Dashboard.'
                                  : 'Belum ada inovasi yang ditambahkan.'}
                              </p>
                              <p className="text-[11px] text-stone-500">
                                {roadmapFilterTab !== 'all' ? (
                                  <button
                                    type="button"
                                    onClick={() => setRoadmapFilterTab('all')}
                                    className="text-emerald-600 underline font-semibold"
                                  >
                                    Tampilkan semua inovasi
                                  </button>
                                ) : (
                                  'Gunakan tombol "Tambah Inovasi" atau "AI Inspirasi" di atas untuk membuat fitur baru.'
                                )}
                              </p>
                            </div>
                          );
                        }

                        return (
                          <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
                            {filteredFeatures.map((feat) => {
                              const votesCount = featureVotes[feat.id] || 0;
                              const isDraft = !!feat.isDraft;

                              return (
                                <div
                                  key={feat.id}
                                  className={`p-4 sm:p-5 rounded-2xl border transition-all flex flex-col justify-between space-y-3 relative group ${
                                    isDraft
                                      ? 'bg-amber-50/30 dark:bg-amber-950/20 border-amber-300/80 dark:border-amber-800/60'
                                      : 'bg-stone-50 dark:bg-emerald-900/25 border-stone-200 dark:border-emerald-800/70 hover:border-emerald-400 dark:hover:border-emerald-600'
                                  }`}
                                >
                                  <div className="space-y-2.5">
                                    {/* Visibility Banner & 1-Click Fast Toggle */}
                                    <div className={`flex items-center justify-between px-3 py-1.5 rounded-xl text-[10px] font-bold border transition-all ${
                                      isDraft
                                        ? 'bg-amber-500/10 border-amber-400/40 text-amber-800 dark:text-amber-300'
                                        : 'bg-emerald-500/10 border-emerald-400/40 text-emerald-800 dark:text-emerald-300'
                                    }`}>
                                      <div className="flex items-center gap-1.5">
                                        {isDraft ? (
                                          <>
                                            <EyeOff className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400" />
                                            <span>MODE DRAF (Tersembunyi dari Dashboard)</span>
                                          </>
                                        ) : (
                                          <>
                                            <Eye className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
                                            <span>TAMPIL DI DASHBOARD &amp; PUBLIK</span>
                                          </>
                                        )}
                                      </div>

                                      {/* Fast 1-Click Toggle Button */}
                                      <button
                                        type="button"
                                        onClick={() => {
                                          toggleRoadmapFeatureDraft(feat.id);
                                          const nextIsDraft = !feat.isDraft;
                                          setRoadmapSuccessMessage(
                                            nextIsDraft
                                              ? `Inovasi "${feat.title}" dialihkan ke MODE DRAF (tersembunyi dari Dashboard).`
                                              : `Inovasi "${feat.title}" sekarang TAMPIL di Dashboard & Publik!`
                                          );
                                          setTimeout(() => setRoadmapSuccessMessage(null), 4000);
                                        }}
                                        className={`px-2 py-0.5 rounded-lg text-[10px] font-extrabold transition-all flex items-center gap-1 cursor-pointer shadow-xs ${
                                          isDraft
                                            ? 'bg-emerald-700 hover:bg-emerald-600 text-white'
                                            : 'bg-amber-600 hover:bg-amber-500 text-white'
                                        }`}
                                        title={isDraft ? 'Klik untuk tampilkan di Dashboard' : 'Klik untuk sembunyikan dan jadikan draf'}
                                      >
                                        {isDraft ? (
                                          <>
                                            <Eye className="w-3 h-3" />
                                            <span>Tampilkan</span>
                                          </>
                                        ) : (
                                          <>
                                            <EyeOff className="w-3 h-3" />
                                            <span>Jadikan Draf</span>
                                          </>
                                        )}
                                      </button>
                                    </div>

                                    {/* Top Row: Icon, Status Badge, Target Date */}
                                    <div className="flex items-start justify-between gap-2">
                                      <div className="flex items-center gap-2.5">
                                        <div className="w-9 h-9 rounded-xl bg-white dark:bg-emerald-950 border border-stone-200 dark:border-emerald-800 flex items-center justify-center shadow-xs">
                                          {renderAdminFeatureIcon(feat.iconName)}
                                        </div>
                                        <div>
                                          <span className="text-[10px] font-extrabold uppercase text-stone-400 tracking-wider">
                                            {feat.category}
                                          </span>
                                          <h4 className="font-bold text-xs sm:text-sm text-stone-900 dark:text-stone-100 font-serif">
                                            {feat.title}
                                          </h4>
                                        </div>
                                      </div>

                                      <span className={`text-[9px] font-black uppercase px-2 py-0.5 rounded-full border ${feat.badgeColor}`}>
                                        {feat.statusLabel}
                                      </span>
                                    </div>

                                    <p className="text-[11px] text-stone-600 dark:text-stone-300 leading-relaxed line-clamp-2">
                                      {feat.description}
                                    </p>

                                    {/* Highlights Pill List */}
                                    {feat.highlights && feat.highlights.length > 0 && (
                                      <div className="flex flex-wrap gap-1 pt-0.5">
                                        {feat.highlights.map((h, i) => (
                                          <span
                                            key={i}
                                            className="text-[9px] px-2 py-0.5 rounded-lg bg-white dark:bg-emerald-950/80 border border-stone-200 dark:border-emerald-800 text-stone-600 dark:text-stone-300"
                                          >
                                            ✓ {h}
                                          </span>
                                        ))}
                                      </div>
                                    )}

                                    {/* Milestone Checklist (Sistem Milestone 5 Tahap) */}
                                    <div className="mt-1 space-y-1.5 bg-stone-100/70 dark:bg-emerald-950/50 p-2.5 rounded-xl border border-stone-200/80 dark:border-emerald-800/50">
                                      <div className="flex items-center justify-between text-[10px] font-bold uppercase tracking-wider">
                                        <span className="flex items-center gap-1 text-emerald-800 dark:text-emerald-300">
                                          <CheckCircle2 className="w-3 h-3 text-emerald-600 dark:text-emerald-400" />
                                          <span>Milestone Tahapan Pengerjaan</span>
                                        </span>
                                        <span className="font-mono text-stone-500 dark:text-stone-400">
                                          {(feat.milestones || []).filter(m => m.isCompleted).length} / {(feat.milestones || []).length || 5} Selesai
                                        </span>
                                      </div>

                                      <div className="space-y-1">
                                        {(feat.milestones || DEFAULT_ROADMAP_MILESTONES).map((m) => {
                                          const isDone = m.isCompleted;
                                          return (
                                            <button
                                              key={m.id}
                                              type="button"
                                              onClick={() => {
                                                toggleRoadmapMilestone(feat.id, m.id);
                                                setRoadmapSuccessMessage(`Milestone "${m.title}" diperbarui!`);
                                                setTimeout(() => setRoadmapSuccessMessage(null), 3000);
                                              }}
                                              className={`w-full text-left px-2 py-1 rounded-lg text-[11px] transition-all flex items-center gap-2 cursor-pointer ${
                                                isDone
                                                  ? 'bg-emerald-100/80 dark:bg-emerald-900/40 text-emerald-900 dark:text-emerald-200 font-semibold'
                                                  : 'hover:bg-white dark:hover:bg-emerald-900/30 text-stone-600 dark:text-stone-400 font-normal'
                                              }`}
                                              title={isDone ? 'Klik untuk tandai belum selesai' : 'Klik untuk tandai selesai'}
                                            >
                                              {isDone ? (
                                                <CheckSquare className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400 shrink-0" />
                                              ) : (
                                                <Square className="w-3.5 h-3.5 text-stone-400 shrink-0" />
                                              )}
                                              <span className={`truncate flex-1 ${isDone ? 'line-through opacity-80' : ''}`}>
                                                {m.title}
                                              </span>
                                              <span className="text-[9px] font-mono font-bold opacity-75 shrink-0">
                                                +{m.percentageWeight}%
                                              </span>
                                            </button>
                                          );
                                        })}
                                      </div>
                                    </div>
                                  </div>

                                  {/* Progress & Actions Row */}
                                  <div className="pt-2.5 border-t border-stone-200/70 dark:border-emerald-900/60 space-y-2">
                                    <div className="flex items-center justify-between text-[11px]">
                                      <span className="text-stone-500 flex items-center gap-1">
                                        <Clock className="w-3 h-3 text-stone-400" />
                                        <span>Target: <b>{feat.estimatedRelease}</b></span>
                                      </span>
                                      <span className="font-bold text-emerald-700 dark:text-emerald-300">
                                        {feat.progressPercent}% Selesai
                                      </span>
                                    </div>

                                    {/* Progress Bar */}
                                    <div className="w-full h-1.5 rounded-full bg-stone-200 dark:bg-emerald-900/60 overflow-hidden">
                                      <div
                                        className="h-full rounded-full bg-gradient-to-r from-emerald-600 to-amber-400 transition-all"
                                        style={{ width: `${feat.progressPercent}%` }}
                                      />
                                    </div>

                                    {/* Bottom Row Buttons */}
                                    <div className="flex items-center justify-between pt-1">
                                      <span className="text-[10px] text-rose-600 font-bold flex items-center gap-1">
                                        <Heart className="w-3 h-3 fill-rose-500" />
                                        <span>{votesCount} Suara Vote</span>
                                      </span>

                                      <div className="flex items-center gap-1.5">
                                        <button
                                          type="button"
                                          onClick={() => handleOpenEditRoadmap(feat)}
                                          className="px-2.5 py-1 rounded-lg bg-white dark:bg-emerald-950 hover:bg-emerald-50 dark:hover:bg-emerald-900/50 border border-stone-200 dark:border-emerald-800 text-[11px] font-bold text-stone-700 dark:text-stone-200 transition-all flex items-center gap-1 cursor-pointer"
                                        >
                                          <Edit3 className="w-3 h-3 text-emerald-600" />
                                          <span>Edit</span>
                                        </button>

                                        <button
                                          type="button"
                                          onClick={() => handleDeleteRoadmap(feat.id, feat.title)}
                                          className="px-2.5 py-1 rounded-lg bg-rose-50 dark:bg-rose-950/50 hover:bg-rose-100 text-rose-700 dark:text-rose-300 border border-rose-200 dark:border-rose-900/50 text-[11px] font-bold transition-all flex items-center gap-1 cursor-pointer"
                                          title="Hapus Inovasi"
                                        >
                                          <Trash2 className="w-3 h-3" />
                                          <span>Hapus</span>
                                        </button>
                                      </div>
                                    </div>
                                  </div>
                                </div>
                              );
                            })}
                          </div>
                        );
                      })()}
                    </div>

                    {/* Section Aspirasi & Usulan Ide Fitur dari Pengguna */}
                    <div className="pt-4 border-t border-stone-100 dark:border-emerald-900/40 space-y-3">
                      <div className="flex items-center justify-between">
                        <div className="space-y-0.5">
                          <h4 className="text-xs sm:text-sm font-bold text-stone-900 dark:text-stone-100 flex items-center gap-2">
                            <MessageSquare className="w-4 h-4 text-purple-600 dark:text-purple-400" />
                            <span>Aspirasi &amp; Request Ide dari Pengguna ({userFeatureRequests?.length || 0})</span>
                          </h4>
                          <p className="text-[11px] text-stone-500">
                            Masukan yang dikirimkan langsung oleh pembeli lewat formulir usulan ide di halaman /roadmap.
                          </p>
                        </div>
                      </div>

                      {(!userFeatureRequests || userFeatureRequests.length === 0) ? (
                        <div className="p-4 rounded-2xl bg-stone-50 dark:bg-emerald-900/20 border border-dashed border-stone-200 dark:border-emerald-800/60 text-center text-xs text-stone-500">
                          Belum ada request ide baru dari pengguna saat ini.
                        </div>
                      ) : (
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                          {userFeatureRequests.map((req) => (
                            <div
                              key={req.id}
                              className="p-3.5 rounded-2xl bg-purple-50/50 dark:bg-purple-950/20 border border-purple-200/70 dark:border-purple-800/40 space-y-2.5 flex flex-col justify-between"
                            >
                              <div className="space-y-1">
                                <span className="text-[9px] font-bold text-purple-700 dark:text-purple-300 uppercase tracking-wider flex items-center gap-1">
                                  <Clock className="w-3 h-3" />
                                  <span>{new Date(req.submittedAt).toLocaleDateString('id-ID', { day: 'numeric', month: 'short', year: 'numeric' })}</span>
                                </span>
                                <p className="text-xs text-stone-800 dark:text-stone-200 italic leading-relaxed">
                                  &ldquo;{req.text}&rdquo;
                                </p>
                              </div>

                              <div className="flex items-center justify-end gap-2 pt-1 border-t border-purple-100 dark:border-purple-900/40">
                                <button
                                  type="button"
                                  onClick={() => handleConvertUserRequest(req)}
                                  className="px-2.5 py-1 rounded-lg bg-emerald-700 hover:bg-emerald-600 text-white text-[10px] font-bold transition-all flex items-center gap-1 cursor-pointer"
                                >
                                  <Plus className="w-3 h-3" />
                                  <span>Jadikan Roadmap</span>
                                </button>
                                <button
                                  type="button"
                                  onClick={() => deleteFeatureRequest(req.id)}
                                  className="px-2 py-1 rounded-lg hover:bg-rose-100 text-rose-600 dark:text-rose-300 text-[10px] font-bold transition-all cursor-pointer"
                                  title="Hapus Usulan"
                                >
                                  <Trash2 className="w-3 h-3" />
                                </button>
                              </div>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>

                  </div>
                </section>
              )}

              {/* ================= SECTION: PENGATURAN KREDENSIAL LOGIN ADMIN (EMAIL, PASSWORD, PIN) ================= */}
              {(activeMenu === 'admin-auth' || activeMenu === 'all') && (
                <section className="space-y-4 animate-fade-in">
                  <div className="p-5 sm:p-6 rounded-3xl bg-white dark:bg-emerald-950/40 border border-stone-200/90 dark:border-emerald-800/70 shadow-sm space-y-4">
                    <div className="flex items-center gap-3 pb-4 border-b border-stone-100 dark:border-emerald-900/40">
                      <div className="p-3 rounded-2xl bg-amber-100 dark:bg-amber-950/70 text-amber-700 dark:text-amber-300 shadow-xs">
                        <KeyRound className="w-6 h-6" />
                      </div>
                      <div>
                        <h3 className="text-base sm:text-lg font-bold font-serif text-stone-900 dark:text-stone-100">
                          Kredensial Login Admin
                        </h3>
                        <p className="text-xs text-stone-500 dark:text-stone-400 mt-0.5">
                          Login aktif sebagai <b>{adminSessionEmail || 'admin'}</b>. Verifikasi email, password, dan PIN kini dilakukan di server.
                        </p>
                      </div>
                    </div>

                    <div className="space-y-2 text-xs text-stone-700 dark:text-stone-300 leading-relaxed">
                      <p>
                        Demi keamanan, kredensial admin tidak lagi disimpan di browser. Untuk mengganti email, password, atau PIN,
                        ubah Environment Variables di Vercel (<i>Project Settings → Environment Variables</i>), lalu lakukan redeploy:
                      </p>
                      <ul className="space-y-1.5 font-mono text-[11px]">
                        <li className="p-2 rounded-xl bg-stone-50 dark:bg-emerald-900/30 border border-stone-200 dark:border-emerald-800"><b>ADMIN_EMAIL</b> — email login admin</li>
                        <li className="p-2 rounded-xl bg-stone-50 dark:bg-emerald-900/30 border border-stone-200 dark:border-emerald-800"><b>ADMIN_PASSWORD</b> — password login admin (gunakan password kuat)</li>
                        <li className="p-2 rounded-xl bg-stone-50 dark:bg-emerald-900/30 border border-stone-200 dark:border-emerald-800"><b>ADMIN_PIN</b> — PIN keamanan admin</li>
                        <li className="p-2 rounded-xl bg-stone-50 dark:bg-emerald-900/30 border border-stone-200 dark:border-emerald-800"><b>ADMIN_API_SECRET</b> — teks acak minimal 32 karakter untuk menandatangani sesi</li>
                      </ul>
                      <p className="text-[11px] text-stone-500 dark:text-stone-400">
                        Mengganti <b>ADMIN_API_SECRET</b> atau <b>ADMIN_EMAIL</b> akan otomatis mengeluarkan semua sesi admin yang sedang aktif.
                      </p>
                    </div>
                  </div>
                </section>
              )}

              {(activeMenu === 'quotes' || activeMenu === 'all') && (
                <section className="space-y-4 animate-fade-in">
                  <div className="p-5 sm:p-6 rounded-3xl bg-white dark:bg-emerald-950/40 border border-stone-200/90 dark:border-emerald-800/70 shadow-sm space-y-5">
                    {/* Header */}
                    <div className="flex items-center justify-between flex-wrap gap-3">
                      <div className="flex items-center gap-2">
                        <BookOpen className="w-4 h-4 text-amber-600 dark:text-amber-400" />
                        <h3 className="text-sm font-bold text-stone-900 dark:text-stone-100">
                          Nasehat, Doa & Kata Motivasi
                        </h3>
                        <span className="text-xs px-2 py-0.5 rounded-full bg-amber-100 dark:bg-amber-900/40 text-amber-700 dark:text-amber-400 border border-amber-200 dark:border-amber-800">
                          {inspirationalQuotes?.filter(q => q.isActive).length ?? 0} Aktif / {inspirationalQuotes?.length ?? 0} Total
                        </span>
                      </div>
                      <div className="flex items-center gap-2">
                        <button
                          onClick={() => syncQuotesFromServer()}
                          className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold bg-stone-100 dark:bg-stone-800 text-stone-600 dark:text-stone-300 hover:bg-stone-200 dark:hover:bg-stone-700 border border-stone-200 dark:border-stone-700 transition-all"
                        >
                          <RefreshCw className="w-3.5 h-3.5" />
                          Sync
                        </button>
                        <button
                          onClick={async () => {
                            setQuoteSaveLoading(true);
                            const result = await broadcastQuotesToServer(inspirationalQuotes || []);
                            setQuoteSaveLoading(false);
                            setQuoteSaveSuccess(result.success ? 'Berhasil disimpan ke cloud ☁️' : 'Gagal menyimpan');
                            setTimeout(() => setQuoteSaveSuccess(null), 3000);
                          }}
                          disabled={quoteSaveLoading}
                          className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold bg-emerald-600 hover:bg-emerald-700 text-white transition-all disabled:opacity-50"
                        >
                          {quoteSaveLoading ? <RefreshCw className="w-3.5 h-3.5 animate-spin" /> : <Check className="w-3.5 h-3.5" />}
                          Simpan ke Cloud
                        </button>
                        <button
                          onClick={() => {
                            setEditingQuoteId(null);
                            setQuoteText('');
                            setQuoteAuthor('Nasehat Ulama');
                            setQuoteCategory('nasehat');
                            setQuoteIsActive(true);
                            setIsQuoteModalOpen(true);
                          }}
                          className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold bg-amber-500 hover:bg-amber-600 text-white transition-all"
                        >
                          <Plus className="w-3.5 h-3.5" />
                          Tambah Nasehat
                        </button>
                      </div>
                    </div>

                    {quoteSaveSuccess && (
                      <div className="text-xs text-emerald-700 dark:text-emerald-400 bg-emerald-50 dark:bg-emerald-900/20 border border-emerald-200 dark:border-emerald-800 rounded-xl px-3 py-2">
                        {quoteSaveSuccess}
                      </div>
                    )}

                    {/* Filter tabs */}
                    <div className="flex items-center gap-1.5 flex-wrap">
                      {(['all', 'nasehat', 'doa', 'motivasi', 'penyemangat'] as const).map((cat) => (
                        <button
                          key={cat}
                          onClick={() => setQuoteFilterCat(cat)}
                          className={`px-3 py-1 rounded-full text-xs font-semibold transition-all border ${
                            quoteFilterCat === cat
                              ? 'bg-amber-500 text-white border-amber-500 shadow-sm'
                              : 'bg-stone-100 dark:bg-stone-800 text-stone-600 dark:text-stone-300 border-stone-200 dark:border-stone-700 hover:border-amber-300'
                          }`}
                        >
                          {cat === 'all' ? 'Semua' : cat === 'nasehat' ? '📖 Nasehat Ulama' : cat === 'doa' ? '🤲 Doa' : cat === 'motivasi' ? '⭐ Motivasi' : '⚡ Penyemangat'}
                        </button>
                      ))}
                    </div>

                    {/* Quotes list */}
                    <div className="space-y-3">
                      {(inspirationalQuotes || [])
                        .filter(q => quoteFilterCat === 'all' || q.category === quoteFilterCat)
                        .map((quote) => (
                          <div
                            key={quote.id}
                            className={`p-4 rounded-2xl border transition-all ${
                              quote.isActive
                                ? 'bg-amber-50/60 dark:bg-amber-950/20 border-amber-200/60 dark:border-amber-800/40'
                                : 'bg-stone-50 dark:bg-stone-900/30 border-stone-200 dark:border-stone-800 opacity-60'
                            }`}
                          >
                            <div className="flex items-start justify-between gap-3">
                              <div className="flex-1 min-w-0">
                                <div className="flex items-center gap-2 mb-1.5 flex-wrap">
                                  <span className={`text-xs px-2 py-0.5 rounded-full font-semibold border ${
                                    quote.category === 'nasehat' ? 'bg-amber-100 dark:bg-amber-900/40 text-amber-700 dark:text-amber-400 border-amber-200 dark:border-amber-800' :
                                    quote.category === 'doa' ? 'bg-emerald-100 dark:bg-emerald-900/40 text-emerald-700 dark:text-emerald-400 border-emerald-200 dark:border-emerald-800' :
                                    quote.category === 'motivasi' ? 'bg-blue-100 dark:bg-blue-900/40 text-blue-700 dark:text-blue-400 border-blue-200 dark:border-blue-800' :
                                    'bg-purple-100 dark:bg-purple-900/40 text-purple-700 dark:text-purple-400 border-purple-200 dark:border-purple-800'
                                  }`}>
                                    {quote.category === 'nasehat' ? '📖 Nasehat' : quote.category === 'doa' ? '🤲 Doa' : quote.category === 'motivasi' ? '⭐ Motivasi' : '⚡ Penyemangat'}
                                  </span>
                                  {!quote.isActive && (
                                    <span className="text-xs px-2 py-0.5 rounded-full bg-stone-200 dark:bg-stone-700 text-stone-500 dark:text-stone-400 border border-stone-300 dark:border-stone-600">
                                      Nonaktif
                                    </span>
                                  )}
                                </div>
                                <p className="text-xs text-stone-700 dark:text-stone-200 italic leading-relaxed line-clamp-3 whitespace-pre-line">
                                  "{quote.text}"
                                </p>
                                <p className="text-xs text-amber-700 dark:text-amber-400 font-semibold mt-1">
                                  — {quote.author}
                                </p>
                              </div>
                              <div className="flex items-center gap-1 shrink-0">
                                {/* Toggle active */}
                                <button
                                  onClick={() => toggleQuoteActive(quote.id)}
                                  className={`p-1.5 rounded-lg transition-all ${
                                    quote.isActive
                                      ? 'text-emerald-600 hover:bg-emerald-100 dark:hover:bg-emerald-900/30'
                                      : 'text-stone-400 hover:bg-stone-100 dark:hover:bg-stone-800'
                                  }`}
                                  title={quote.isActive ? 'Nonaktifkan' : 'Aktifkan'}
                                >
                                  {quote.isActive
                                    ? <ToggleRight className="w-4 h-4" />
                                    : <ToggleLeft className="w-4 h-4" />}
                                </button>
                                {/* Edit */}
                                <button
                                  onClick={() => {
                                    setEditingQuoteId(quote.id);
                                    setQuoteText(quote.text);
                                    setQuoteAuthor(quote.author);
                                    setQuoteCategory(quote.category);
                                    setQuoteIsActive(quote.isActive);
                                    setIsQuoteModalOpen(true);
                                  }}
                                  className="p-1.5 rounded-lg text-blue-600 hover:bg-blue-100 dark:hover:bg-blue-900/30 transition-all"
                                  title="Edit"
                                >
                                  <Edit3 className="w-3.5 h-3.5" />
                                </button>
                                {/* Delete */}
                                <button
                                  onClick={() => {
                                    if (confirm('Hapus kutipan ini?')) deleteQuote(quote.id);
                                  }}
                                  className="p-1.5 rounded-lg text-red-500 hover:bg-red-100 dark:hover:bg-red-900/30 transition-all"
                                  title="Hapus"
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                </button>
                              </div>
                            </div>
                          </div>
                        ))}
                      {(inspirationalQuotes || []).filter(q => quoteFilterCat === 'all' || q.category === quoteFilterCat).length === 0 && (
                        <div className="text-center py-8 text-stone-400 dark:text-stone-500 text-sm">
                          Belum ada kutipan di kategori ini. Klik <strong>Tambah Nasehat</strong> untuk menambahkan.
                        </div>
                      )}
                    </div>
                  </div>

                  {/* Add/Edit Quote Modal */}
                  {isQuoteModalOpen && (
                    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-4 bg-black/60 backdrop-blur-sm">
                      <div className="w-full max-w-lg bg-white dark:bg-[#0f1f14] rounded-3xl shadow-2xl p-6 space-y-4 max-h-[90vh] overflow-y-auto">
                        <div className="flex items-center justify-between">
                          <h3 className="font-bold text-base text-stone-900 dark:text-stone-100">
                            {editingQuoteId ? 'Edit Kutipan' : 'Tambah Kutipan Baru'}
                          </h3>
                          <button onClick={() => setIsQuoteModalOpen(false)} className="p-1.5 rounded-xl text-stone-400 hover:bg-stone-100 dark:hover:bg-stone-800">
                            <X className="w-4 h-4" />
                          </button>
                        </div>
                        
                        {/* Category */}
                        <div>
                          <label className="block text-xs font-semibold text-stone-600 dark:text-stone-400 mb-1.5">Kategori</label>
                          <div className="flex flex-wrap gap-2">
                            {(['nasehat', 'doa', 'motivasi', 'penyemangat'] as QuoteCategory[]).map(cat => (
                              <button
                                key={cat}
                                onClick={() => setQuoteCategory(cat)}
                                className={`px-3 py-1.5 rounded-xl text-xs font-semibold border transition-all ${
                                  quoteCategory === cat
                                    ? 'bg-amber-500 text-white border-amber-500'
                                    : 'bg-stone-100 dark:bg-stone-800 text-stone-600 dark:text-stone-300 border-stone-200 dark:border-stone-700'
                                }`}
                              >
                                {cat === 'nasehat' ? '📖 Nasehat Ulama' : cat === 'doa' ? '🤲 Doa' : cat === 'motivasi' ? '⭐ Motivasi' : '⚡ Penyemangat'}
                              </button>
                            ))}
                          </div>
                        </div>

                        {/* Text */}
                        <div>
                          <label className="block text-xs font-semibold text-stone-600 dark:text-stone-400 mb-1.5">Teks Kutipan *</label>
                          <textarea
                            value={quoteText}
                            onChange={e => setQuoteText(e.target.value)}
                            rows={4}
                            placeholder="Tulis kutipan nasehat, doa, atau motivasi..."
                            className="w-full text-sm bg-stone-50 dark:bg-stone-900/50 border border-stone-200 dark:border-stone-700 rounded-xl px-3 py-2.5 text-stone-900 dark:text-stone-100 placeholder-stone-400 focus:outline-none focus:ring-2 focus:ring-amber-400/40 focus:border-amber-400 resize-none"
                          />
                        </div>

                        {/* Author */}
                        <div>
                          <label className="block text-xs font-semibold text-stone-600 dark:text-stone-400 mb-1.5">Sumber / Penulis *</label>
                          <input
                            value={quoteAuthor}
                            onChange={e => setQuoteAuthor(e.target.value)}
                            placeholder="Contoh: Nasehat Ulama, QS. Al-Baqarah: 201, Ibnu Qayyim..."
                            className="w-full text-sm bg-stone-50 dark:bg-stone-900/50 border border-stone-200 dark:border-stone-700 rounded-xl px-3 py-2.5 text-stone-900 dark:text-stone-100 placeholder-stone-400 focus:outline-none focus:ring-2 focus:ring-amber-400/40 focus:border-amber-400"
                          />
                        </div>

                        {/* Active toggle */}
                        <div className="flex items-center gap-3">
                          <button
                            onClick={() => setQuoteIsActive(!quoteIsActive)}
                            className={`relative w-10 h-5 rounded-full transition-colors ${quoteIsActive ? 'bg-emerald-500' : 'bg-stone-300 dark:bg-stone-600'}`}
                          >
                            <span className={`absolute top-0.5 left-0.5 w-4 h-4 bg-white rounded-full shadow transition-transform ${quoteIsActive ? 'translate-x-5' : 'translate-x-0'}`} />
                          </button>
                          <span className="text-xs text-stone-600 dark:text-stone-400">{quoteIsActive ? 'Aktif (tampil di dashboard)' : 'Nonaktif (tersimpan tapi tidak tampil)'}</span>
                        </div>

                        {/* Actions */}
                        <div className="flex gap-2 pt-2">
                          <button
                            onClick={() => setIsQuoteModalOpen(false)}
                            className="flex-1 py-2.5 rounded-xl text-sm font-semibold bg-stone-100 dark:bg-stone-800 text-stone-700 dark:text-stone-300 hover:bg-stone-200 dark:hover:bg-stone-700 transition-all"
                          >
                            Batal
                          </button>
                          <button
                            disabled={!quoteText.trim() || !quoteAuthor.trim()}
                            onClick={() => {
                              if (editingQuoteId) {
                                updateQuote(editingQuoteId, {
                                  text: quoteText.trim(),
                                  author: quoteAuthor.trim(),
                                  category: quoteCategory,
                                  isActive: quoteIsActive,
                                });
                              } else {
                                addQuote({
                                  text: quoteText.trim(),
                                  author: quoteAuthor.trim(),
                                  category: quoteCategory,
                                  isActive: quoteIsActive,
                                });
                              }
                              setIsQuoteModalOpen(false);
                            }}
                            className="flex-1 py-2.5 rounded-xl text-sm font-semibold bg-amber-500 hover:bg-amber-600 text-white transition-all disabled:opacity-40 disabled:cursor-not-allowed"
                          >
                            {editingQuoteId ? 'Simpan Perubahan' : 'Tambah Kutipan'}
                          </button>
                        </div>
                      </div>
                    </div>
                  )}
                </section>
              )}
              {/* ================= SECTION: SETTINGS (PENGATURAN & KEAMANAN) ================= */}
              {(activeMenu === 'settings' || activeMenu === 'all') && (
                <section className="space-y-4 animate-fade-in">
                  <div className="p-5 sm:p-6 rounded-3xl bg-white dark:bg-emerald-950/40 border border-stone-200/90 dark:border-emerald-800/70 shadow-sm space-y-4">
                    <div className="flex items-center gap-2">
                      <Settings className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
                      <h3 className="text-sm font-bold text-stone-900 dark:text-stone-100">
                        Pengaturan CMS & Keamanan Sistem
                      </h3>
                    </div>

                    {/* KELOLA KREDENSIAL LOGIN ADMIN (EMAIL, PASSWORD, PIN) QUICK CARD */}
                    <div className="p-4 sm:p-5 rounded-2xl bg-stone-50 dark:bg-emerald-900/30 border border-stone-200 dark:border-emerald-800 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                      <div className="space-y-1">
                        <div className="flex items-center gap-2">
                          <KeyRound className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
                          <span className="font-bold text-xs sm:text-sm text-stone-900 dark:text-stone-100">
                            Pengaturan Kredensial Login Admin (Email, Password, PIN)
                          </span>
                        </div>
                        <p className="text-stone-500 text-[11px] leading-relaxed">
                          Login aktif sebagai <b>{adminSessionEmail || 'admin'}</b>. Kredensial admin diatur melalui Environment Variables di server.
                        </p>
                      </div>

                      <button
                        type="button"
                        onClick={() => setActiveMenu('admin-auth')}
                        className="px-4 py-2 rounded-xl bg-amber-500 hover:bg-amber-600 text-white font-bold text-xs transition-all active:scale-95 shadow-xs flex items-center gap-1.5 cursor-pointer shrink-0"
                      >
                        <KeyRound className="w-3.5 h-3.5" />
                        <span>Buka Setting Kredensial</span>
                      </button>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
                      <div className="p-4 rounded-2xl bg-stone-50 dark:bg-emerald-900/30 border border-stone-200 dark:border-emerald-800 space-y-2">
                        <div className="flex items-center justify-between">
                          <span className="font-bold text-stone-800 dark:text-stone-200">Sesi Keamanan Admin</span>
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300 border border-emerald-300 dark:border-emerald-700 shadow-2xs">
                            <span className="w-1.5 h-1.5 rounded-full bg-emerald-600 animate-pulse" />
                            Sesi Aktif (Persisten)
                          </span>
                        </div>
                        <p className="text-stone-500 text-[11px] leading-relaxed">
                          Sesi admin tersimpan aman di perangkat ini (tidak logout otomatis saat halaman di-refresh). Klik tombol di bawah jika Anda ingin mengakhiri sesi dan mengunci panel admin.
                        </p>
                        <div className="flex items-center gap-2 pt-1 flex-wrap">
                          <button
                            type="button"
                            onClick={handleLockAdmin}
                            className="px-3 py-1.5 rounded-xl bg-rose-600 hover:bg-rose-500 text-white font-bold text-xs transition-all cursor-pointer flex items-center gap-1.5 shadow-xs"
                          >
                            <LogOut className="w-3.5 h-3.5" />
                            <span>Kunci Panel Sekarang</span>
                          </button>
                        </div>
                      </div>

                      <div className="p-4 rounded-2xl bg-stone-50 dark:bg-emerald-900/30 border border-stone-200 dark:border-emerald-800 space-y-2">
                        <span className="font-bold text-stone-800 dark:text-stone-200">Cadangan &amp; Pemulihan Data</span>
                        <p className="text-stone-500 text-[11px] leading-relaxed">
                          Unduh seluruh data daftar pembeli, order ID, dan tanggal pembelian dalam format JSON untuk arsip berkala.
                        </p>
                        <button
                          type="button"
                          onClick={handleExportData}
                          className="px-3 py-1.5 rounded-xl bg-emerald-800 hover:bg-emerald-700 text-white font-bold text-xs transition-all flex items-center gap-1.5 cursor-pointer"
                        >
                          <Download className="w-3.5 h-3.5" />
                          <span>Unduh Backup JSON ({totalBuyers} Akun)</span>
                        </button>
                      </div>
                    </div>
                  </div>
                </section>
              )}

            </main>

          </div>

        </div>
      )}

      {/* MODAL INSPIRASI INOVASI AI (DEDICATED EXPLORER) */}
      {isAIInspirationModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs animate-fade-in">
          <div className="w-full max-w-xl max-h-[92vh] overflow-y-auto rounded-3xl bg-white dark:bg-[#071610] border border-stone-200 dark:border-emerald-800 shadow-2xl p-5 sm:p-6 space-y-4">
            
            {/* Modal Header */}
            <div className="flex items-center justify-between pb-3 border-b border-stone-100 dark:border-emerald-900/50">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-2xl bg-gradient-to-tr from-amber-500 to-emerald-700 text-white flex items-center justify-center shadow-md">
                  <Sparkles className="w-5 h-5 text-amber-200" />
                </div>
                <div>
                  <h3 className="font-bold text-sm sm:text-base text-stone-900 dark:text-stone-100 font-serif">
                    AI Asisten Inovasi &amp; Roadmap Cerdas
                  </h3>
                  <p className="text-[11px] text-stone-500">
                    Eksplorasi ide fitur baru dan buat poin keunggulan otomatis dengan 1-klik
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={() => setIsAIInspirationModalOpen(false)}
                className="p-1.5 rounded-xl hover:bg-stone-100 dark:hover:bg-emerald-900/50 text-stone-400 hover:text-stone-700 dark:hover:text-stone-200 transition-all cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Filter Kategori Cepat */}
            <div className="space-y-1.5">
              <label className="text-[11px] font-bold text-stone-600 dark:text-stone-400 uppercase tracking-wider">
                Pilih Kategori Inspirasi:
              </label>
              <div className="flex flex-wrap gap-1.5">
                {[
                  { id: 'all', label: 'Semua Kategori' },
                  { id: 'ibadah', label: 'Ibadah' },
                  { id: 'audio', label: 'Audio & Dzikir' },
                  { id: 'finansial', label: 'Finansial Syariah' },
                  { id: 'produktivitas', label: 'Produktivitas' },
                  { id: 'doa', label: 'Doa & Hajat' }
                ].map((cat) => (
                  <button
                    key={cat.id}
                    type="button"
                    onClick={() => {
                      setAiInspirationCategory(cat.id);
                      handleRandomizeAIIdea(cat.id);
                    }}
                    className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer ${
                      aiInspirationCategory === cat.id
                        ? 'bg-emerald-800 text-white shadow-xs'
                        : 'bg-stone-100 hover:bg-stone-200 dark:bg-emerald-950/70 text-stone-700 dark:text-stone-300 border border-stone-200 dark:border-emerald-800'
                    }`}
                  >
                    {cat.label}
                  </button>
                ))}
              </div>
            </div>

            {/* Input Pencarian / Kata Kunci AI */}
            <div className="flex gap-2 pt-1">
              <div className="relative flex-1">
                <Search className="w-3.5 h-3.5 text-stone-400 absolute left-3 top-3" />
                <input
                  type="text"
                  value={aiSearchPrompt}
                  onChange={(e) => setAiSearchPrompt(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      handleSearchAIIdea();
                    }
                  }}
                  placeholder="Ketik topik spesifik (misal: puasa daud, tabungan umroh, waris)..."
                  className="w-full pl-8 pr-3 py-2 rounded-xl bg-stone-50 dark:bg-emerald-950/50 border border-stone-300 dark:border-emerald-800 text-xs text-stone-900 dark:text-stone-100 placeholder:text-stone-400 focus:outline-none focus:ring-2 focus:ring-emerald-500"
                />
              </div>
              <button
                type="button"
                onClick={handleSearchAIIdea}
                disabled={isAIGenerating || !aiSearchPrompt.trim()}
                className="px-4 py-2 rounded-xl bg-emerald-800 hover:bg-emerald-700 text-white text-xs font-bold transition-all shadow-xs disabled:opacity-40 cursor-pointer shrink-0"
              >
                <span>Cari</span>
              </button>
            </div>

            {/* Card Preview Ide Hasil AI */}
            {currentAIIdea && (
              <div className={`p-4 sm:p-5 rounded-2xl bg-gradient-to-br from-amber-500/5 via-emerald-500/5 to-teal-500/10 border border-amber-300/60 dark:border-emerald-700/60 space-y-3.5 transition-all ${isAIGenerating ? 'opacity-50 animate-pulse' : 'opacity-100'}`}>
                
                {/* Header Card Ide: Kategori, Status, Target */}
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-center gap-2.5">
                    <div className="w-10 h-10 rounded-xl bg-white dark:bg-emerald-900 border border-stone-200 dark:border-emerald-700 flex items-center justify-center shadow-xs">
                      {renderAdminFeatureIcon(currentAIIdea.iconName)}
                    </div>
                    <div>
                      <span className="text-[10px] font-black uppercase text-emerald-700 dark:text-emerald-400 tracking-wider">
                        Kategori: {currentAIIdea.category}
                      </span>
                      <h4 className="font-bold text-sm sm:text-base text-stone-900 dark:text-stone-100 font-serif">
                        {currentAIIdea.title}
                      </h4>
                    </div>
                  </div>

                  <div className="flex flex-col items-end gap-1 shrink-0">
                    <span className={`text-[9px] font-black uppercase px-2 py-0.5 rounded-full border ${currentAIIdea.badgeColor}`}>
                      {currentAIIdea.statusLabel}
                    </span>
                    <span className="text-[10px] text-stone-500 dark:text-stone-400 flex items-center gap-1">
                      <Clock className="w-3 h-3 text-stone-400" />
                      {currentAIIdea.targetRelease}
                    </span>
                  </div>
                </div>

                {/* Deskripsi */}
                <p className="text-xs text-stone-600 dark:text-stone-300 leading-relaxed bg-white/70 dark:bg-emerald-950/50 p-3 rounded-xl border border-stone-200/60 dark:border-emerald-800/60">
                  {currentAIIdea.description}
                </p>

                {/* 4 Poin Keunggulan */}
                <div className="space-y-1.5">
                  <span className="text-[11px] font-extrabold text-stone-700 dark:text-stone-300 uppercase tracking-wider block">
                    ✨ Poin Keunggulan Utama Fitur:
                  </span>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                    {currentAIIdea.highlights.map((hl, i) => (
                      <div
                        key={i}
                        className="px-2.5 py-1.5 rounded-lg bg-white dark:bg-emerald-950/60 border border-emerald-200/80 dark:border-emerald-800 text-[11px] text-emerald-900 dark:text-emerald-200 flex items-start gap-1.5 shadow-2xs"
                      >
                        <span className="text-emerald-600 dark:text-emerald-400 font-bold shrink-0">✓</span>
                        <span className="leading-snug">{hl}</span>
                      </div>
                    ))}
                  </div>
                </div>

                {/* 5 Milestones SDLC */}
                <div className="space-y-1.5 pt-1">
                  <span className="text-[11px] font-extrabold text-stone-700 dark:text-stone-300 uppercase tracking-wider block">
                    📋 Tahapan Pengerjaan (5 Milestone):
                  </span>
                  <div className="space-y-1">
                    {currentAIIdea.milestones.map((m, idx) => (
                      <div
                        key={m.id || idx}
                        className="flex items-center justify-between px-2.5 py-1 rounded-lg bg-stone-50 dark:bg-emerald-900/30 border border-stone-200/70 dark:border-emerald-800/60 text-[10px] text-stone-700 dark:text-stone-300"
                      >
                        <span className="truncate">{m.title}</span>
                        <span className="font-mono font-bold text-emerald-700 dark:text-emerald-400 shrink-0">+{m.percentageWeight}%</span>
                      </div>
                    ))}
                  </div>
                </div>

              </div>
            )}

            {/* Bottom Modal Actions */}
            <div className="pt-3 border-t border-stone-100 dark:border-emerald-900/50 flex flex-col sm:flex-row items-center justify-between gap-2.5">
              <button
                type="button"
                onClick={() => handleRandomizeAIIdea()}
                disabled={isAIGenerating}
                className="w-full sm:w-auto px-4 py-2 rounded-xl bg-stone-100 hover:bg-stone-200 dark:bg-emerald-900/50 dark:hover:bg-emerald-900 text-stone-700 dark:text-stone-200 text-xs font-bold transition-all flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-50"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${isAIGenerating ? 'animate-spin' : ''}`} />
                <span>Acak Ide Lain (🎲)</span>
              </button>

              <div className="w-full sm:w-auto flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setIsAIInspirationModalOpen(false)}
                  className="flex-1 sm:flex-none px-4 py-2 rounded-xl border border-stone-200 dark:border-emerald-800 text-stone-600 dark:text-stone-300 text-xs font-bold hover:bg-stone-50 dark:hover:bg-emerald-900/40 cursor-pointer"
                >
                  Tutup
                </button>
                <button
                  type="button"
                  onClick={() => handleApplyAIIdeaToForm()}
                  disabled={!currentAIIdea}
                  className="flex-1 sm:flex-none px-5 py-2 rounded-xl bg-gradient-to-r from-emerald-800 to-teal-700 hover:from-emerald-700 hover:to-teal-600 text-white text-xs font-bold shadow-md transition-all cursor-pointer flex items-center justify-center gap-1.5"
                >
                  <Edit3 className="w-3.5 h-3.5 text-amber-300" />
                  <span>Pakai Ide Ini ke Form Editor</span>
                </button>
              </div>
            </div>

          </div>
        </div>
      )}

      {/* MODAL TAMBAH & EDIT ROADMAP INOVASI */}
      {isRoadmapModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs animate-fade-in">
          <div className="w-full max-w-lg max-h-[90vh] overflow-y-auto rounded-3xl bg-white dark:bg-emerald-950 border border-stone-200 dark:border-emerald-800 shadow-2xl p-5 sm:p-6 space-y-4">
            
            {/* Modal Header */}
            <div className="flex items-center justify-between pb-3 border-b border-stone-100 dark:border-emerald-900/50">
              <div className="flex items-center gap-2">
                <div className="p-2 rounded-xl bg-purple-100 dark:bg-purple-950 text-purple-700 dark:text-purple-300">
                  <Map className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="font-bold text-sm sm:text-base text-stone-900 dark:text-stone-100">
                    {editingRoadmapId ? 'Edit Inovasi Fitur' : 'Tambah Inovasi Baru'}
                  </h3>
                  <p className="text-[11px] text-stone-500">
                    {editingRoadmapId ? 'Perbarui informasi dan progres fitur' : 'Masukkan rencana fitur baru ke roadmap'}
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={() => setIsRoadmapModalOpen(false)}
                className="p-1.5 rounded-xl hover:bg-stone-100 dark:hover:bg-emerald-900/50 text-stone-400 hover:text-stone-700 dark:hover:text-stone-200 transition-all cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* AI Assistant Quick Draft Box */}
            <div className="p-3.5 rounded-2xl bg-gradient-to-br from-amber-500/10 via-emerald-500/10 to-teal-500/10 border border-amber-300/60 dark:border-emerald-700/60 space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-black text-amber-900 dark:text-amber-300 flex items-center gap-1.5 uppercase tracking-wider">
                  <Sparkles className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400" />
                  <span>Bantuan AI: Auto-Generate Inovasi</span>
                </span>
                <button
                  type="button"
                  onClick={handleInlineAIRandomize}
                  disabled={isAIGenerating}
                  className="text-[11px] font-bold text-emerald-700 dark:text-emerald-400 hover:underline flex items-center gap-1 cursor-pointer disabled:opacity-50"
                  title="Acak ide baru secara instan"
                >
                  <RefreshCw className={`w-3 h-3 ${isAIGenerating ? 'animate-spin' : ''}`} />
                  <span>Acak Ide AI</span>
                </button>
              </div>

              <div className="flex gap-2">
                <input
                  type="text"
                  value={aiModalInlinePrompt}
                  onChange={(e) => setAiModalInlinePrompt(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      handleInlineAIGenerateFromPrompt();
                    }
                  }}
                  placeholder="Ketik topik ide (misal: puasa daud, tabungan umroh, ruqyah)..."
                  className="flex-1 px-3 py-1.5 rounded-xl bg-white dark:bg-emerald-950/80 border border-stone-300 dark:border-emerald-700 text-xs text-stone-900 dark:text-stone-100 placeholder:text-stone-400 focus:outline-none focus:ring-1 focus:ring-amber-500"
                />
                <button
                  type="button"
                  onClick={handleInlineAIGenerateFromPrompt}
                  disabled={isAIGenerating}
                  className="px-3 py-1.5 rounded-xl bg-gradient-to-r from-amber-500 to-emerald-600 hover:from-amber-400 hover:to-emerald-500 text-white text-xs font-bold transition-all shadow-xs flex items-center gap-1.5 cursor-pointer disabled:opacity-50 shrink-0"
                >
                  <Sparkles className="w-3.5 h-3.5 text-amber-200" />
                  <span>{isAIGenerating ? 'Menyusun...' : 'Rancang Fitur'}</span>
                </button>
              </div>
            </div>

            {/* Modal Form */}
            <form onSubmit={handleSaveRoadmap} className="space-y-3.5">
              
              {/* Judul Fitur */}
              <div className="space-y-1">
                <label className="text-xs font-bold text-stone-700 dark:text-stone-300">
                  Judul Fitur / Inovasi *
                </label>
                <input
                  type="text"
                  required
                  value={roadmapTitle}
                  onChange={(e) => setRoadmapTitle(e.target.value)}
                  placeholder="Contoh: Audio Murottal &amp; Dzikir Offline"
                  className="w-full px-3.5 py-2.5 rounded-xl bg-stone-50 dark:bg-emerald-900/30 border border-stone-300 dark:border-emerald-700 text-xs sm:text-sm text-stone-900 dark:text-stone-100 focus:outline-none focus:ring-2 focus:ring-emerald-500"
                />
              </div>

              {/* Kategori & Ikon */}
              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1">
                  <label className="text-xs font-bold text-stone-700 dark:text-stone-300">
                    Kategori
                  </label>
                  <select
                    value={roadmapCategory}
                    onChange={(e) => setRoadmapCategory(e.target.value as any)}
                    className="w-full px-3 py-2 rounded-xl bg-stone-50 dark:bg-emerald-900/30 border border-stone-300 dark:border-emerald-700 text-xs text-stone-900 dark:text-stone-100 focus:outline-none focus:ring-2 focus:ring-emerald-500"
                  >
                    <option value="ibadah">Ibadah</option>
                    <option value="produktivitas">Produktivitas</option>
                    <option value="finansial">Finansial</option>
                    <option value="audio">Audio</option>
                    <option value="doa">Doa</option>
                  </select>
                </div>

                <div className="space-y-1">
                  <label className="text-xs font-bold text-stone-700 dark:text-stone-300">
                    Pilihan Ikon
                  </label>
                  <select
                    value={roadmapIcon}
                    onChange={(e) => setRoadmapIcon(e.target.value as any)}
                    className="w-full px-3 py-2 rounded-xl bg-stone-50 dark:bg-emerald-900/30 border border-stone-300 dark:border-emerald-700 text-xs text-stone-900 dark:text-stone-100 focus:outline-none focus:ring-2 focus:ring-emerald-500"
                  >
                    <option value="Compass">🧭 Compass (Kiblat/Arah)</option>
                    <option value="FileText">📄 FileText (Laporan/PDF)</option>
                    <option value="Calculator">🔢 Calculator (Hitung/Zakat)</option>
                    <option value="Headphones">🎧 Headphones (Audio/Murottal)</option>
                    <option value="Mail">✉️ Mail (Surat/Doa)</option>
                    <option value="Sparkles">✨ Sparkles (Inovasi Khusus)</option>
                  </select>
                </div>
              </div>

              {/* Status & Target */}
              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1">
                  <label className="text-xs font-bold text-stone-700 dark:text-stone-300">
                    Status Rilis
                  </label>
                  <select
                    value={roadmapStatus}
                    onChange={(e) => {
                      const newStatus = e.target.value as FeatureStatus;
                      setRoadmapStatus(newStatus);
                      setRoadmapStatusLabel(getStatusMeta(newStatus).defaultLabel);
                    }}
                    className="w-full px-3 py-2 rounded-xl bg-stone-50 dark:bg-emerald-900/30 border border-stone-300 dark:border-emerald-700 text-xs text-stone-900 dark:text-stone-100 focus:outline-none focus:ring-2 focus:ring-emerald-500"
                  >
                    <option value="segera_rilis">Segera Rilis</option>
                    <option value="dalam_pengerjaan">Dalam Pengerjaan</option>
                    <option value="tahap_riset">Tahap Riset</option>
                    <option value="rencana">Rencana Pembaruan</option>
                  </select>
                </div>

                <div className="space-y-1">
                  <label className="text-xs font-bold text-stone-700 dark:text-stone-300">
                    Target Rilis
                  </label>
                  <input
                    type="text"
                    required
                    value={roadmapTarget}
                    onChange={(e) => setRoadmapTarget(e.target.value)}
                    placeholder="Contoh: Desember 2026"
                    className="w-full px-3 py-2 rounded-xl bg-stone-50 dark:bg-emerald-900/30 border border-stone-300 dark:border-emerald-700 text-xs text-stone-900 dark:text-stone-100 focus:outline-none focus:ring-2 focus:ring-emerald-500"
                  />
                </div>
              </div>

              {/* Milestone Checklist Setting */}
              <div className="space-y-2 p-3 rounded-2xl bg-stone-50 dark:bg-emerald-900/20 border border-stone-200 dark:border-emerald-800">
                <div className="flex items-center justify-between">
                  <label className="text-xs font-bold text-stone-800 dark:text-stone-200 flex items-center gap-1.5">
                    <CheckSquare className="w-3.5 h-3.5 text-emerald-600" />
                    <span>Tahapan Pengerjaan (Milestones)</span>
                  </label>
                  <span className="text-[10px] text-stone-500 font-medium">
                    Centang untuk set progres otomatis
                  </span>
                </div>

                <div className="space-y-1.5">
                  {roadmapMilestones.map((m) => (
                    <div
                      key={m.id}
                      onClick={() => handleToggleModalMilestone(m.id)}
                      className={`p-2 rounded-xl border text-xs flex items-center gap-2 cursor-pointer transition-all ${
                        m.isCompleted
                          ? 'bg-emerald-100/70 dark:bg-emerald-900/40 border-emerald-300 dark:border-emerald-700 text-emerald-900 dark:text-emerald-100 font-medium'
                          : 'bg-white dark:bg-emerald-950/60 border-stone-200 dark:border-emerald-800/60 text-stone-700 dark:text-stone-300 hover:border-emerald-300'
                      }`}
                    >
                      {m.isCompleted ? (
                        <CheckSquare className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
                      ) : (
                        <Square className="w-4 h-4 text-stone-400 shrink-0" />
                      )}
                      <span className="flex-1 truncate">{m.title}</span>
                      <span className="text-[10px] font-mono px-1.5 py-0.5 rounded-md bg-stone-200 dark:bg-emerald-800 text-stone-700 dark:text-stone-200 shrink-0">
                        +{m.percentageWeight}%
                      </span>
                    </div>
                  ))}
                </div>
              </div>

              {/* Progress Slider */}
              <div className="space-y-1.5 p-3 rounded-2xl bg-stone-50 dark:bg-emerald-900/20 border border-stone-200 dark:border-emerald-800">
                <div className="flex items-center justify-between text-xs font-bold">
                  <span className="text-stone-700 dark:text-stone-300">Progres Pengerjaan</span>
                  <span className="text-emerald-700 dark:text-emerald-300 font-mono text-sm">{roadmapProgress}%</span>
                </div>
                <input
                  type="range"
                  min="0"
                  max="100"
                  value={roadmapProgress}
                  onChange={(e) => setRoadmapProgress(Number(e.target.value))}
                  className="w-full accent-emerald-600 cursor-pointer"
                />
              </div>

              {/* Deskripsi */}
              <div className="space-y-1">
                <label className="text-xs font-bold text-stone-700 dark:text-stone-300">
                  Deskripsi Fitur *
                </label>
                <textarea
                  required
                  rows={3}
                  value={roadmapDescription}
                  onChange={(e) => setRoadmapDescription(e.target.value)}
                  placeholder="Jelaskan kegunaan dan manfaat fitur ini bagi pengguna..."
                  className="w-full px-3.5 py-2 rounded-xl bg-stone-50 dark:bg-emerald-900/30 border border-stone-300 dark:border-emerald-700 text-xs text-stone-900 dark:text-stone-100 focus:outline-none focus:ring-2 focus:ring-emerald-500 leading-relaxed"
                />
              </div>

              {/* Highlights / Keunggulan */}
              <div className="space-y-1.5">
                <div className="flex items-center justify-between">
                  <label className="text-xs font-bold text-stone-700 dark:text-stone-300">
                    Poin Keunggulan Fitur
                  </label>
                  <button
                    type="button"
                    onClick={handleAIGenerateHighlightsOnly}
                    className="text-[11px] font-bold text-amber-700 dark:text-amber-400 hover:text-amber-800 dark:hover:text-amber-300 flex items-center gap-1 cursor-pointer hover:underline"
                    title="Buatkan 4 poin keunggulan otomatis berdasarkan judul & kategori fitur ini"
                  >
                    <Sparkles className="w-3 h-3 text-amber-500" />
                    <span>✨ AI Buatkan Keunggulan</span>
                  </button>
                </div>
                <div className="flex gap-2">
                  <input
                    type="text"
                    value={highlightInput}
                    onChange={(e) => setHighlightInput(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        e.preventDefault();
                        handleAddHighlight();
                      }
                    }}
                    placeholder="Tambah keunggulan..."
                    className="flex-1 px-3 py-1.5 rounded-xl bg-stone-50 dark:bg-emerald-900/30 border border-stone-300 dark:border-emerald-700 text-xs text-stone-900 dark:text-stone-100"
                  />
                  <button
                    type="button"
                    onClick={handleAddHighlight}
                    className="px-3 py-1.5 rounded-xl bg-stone-200 dark:bg-emerald-800 hover:bg-stone-300 text-xs font-bold text-stone-800 dark:text-stone-100 cursor-pointer"
                  >
                    + Tambah
                  </button>
                </div>

                <div className="flex flex-wrap gap-1.5 pt-1">
                  {roadmapHighlights.map((hl, idx) => (
                    <span
                      key={idx}
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-emerald-50 dark:bg-emerald-900/50 text-emerald-800 dark:text-emerald-200 border border-emerald-200 dark:border-emerald-800 text-[11px]"
                    >
                      <span>✓ {hl}</span>
                      <button
                        type="button"
                        onClick={() => handleRemoveHighlight(idx)}
                        className="text-stone-400 hover:text-rose-500 ml-1 cursor-pointer"
                      >
                        ×
                      </button>
                    </span>
                  ))}
                </div>
              </div>

              {/* Pengaturan Status Publikasi (Draf vs Tampil di Dashboard) */}
              <div className="p-3.5 rounded-2xl bg-stone-100/80 dark:bg-emerald-950/40 border border-stone-200 dark:border-emerald-800/60 space-y-2">
                <div className="flex items-center justify-between">
                  <label className="text-xs font-bold text-stone-800 dark:text-stone-200 flex items-center gap-1.5">
                    {roadmapIsDraft ? (
                      <EyeOff className="w-4 h-4 text-amber-600 dark:text-amber-400" />
                    ) : (
                      <Eye className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
                    )}
                    <span>Status Tampilan di Dashboard</span>
                  </label>
                  <span className={`text-[10px] font-extrabold px-2.5 py-0.5 rounded-full border ${
                    roadmapIsDraft 
                      ? 'bg-amber-100 text-amber-800 dark:bg-amber-950/80 dark:text-amber-300 border-amber-300 dark:border-amber-700' 
                      : 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950/80 dark:text-emerald-300 border-emerald-300 dark:border-emerald-700'
                  }`}>
                    {roadmapIsDraft ? '📁 Mode Draf (Tersembunyi)' : '🟢 Tampil di Dashboard'}
                  </span>
                </div>

                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => setRoadmapIsDraft(false)}
                    className={`p-2.5 rounded-xl text-left border transition-all cursor-pointer ${
                      !roadmapIsDraft
                        ? 'bg-emerald-50 dark:bg-emerald-900/40 border-emerald-500 text-emerald-900 dark:text-emerald-100 shadow-xs ring-1 ring-emerald-500'
                        : 'bg-white dark:bg-emerald-950/60 border-stone-200 dark:border-emerald-800 text-stone-600 dark:text-stone-400 hover:border-emerald-300'
                    }`}
                  >
                    <div className="font-bold text-xs flex items-center gap-1.5 text-emerald-800 dark:text-emerald-300">
                      <Eye className="w-3.5 h-3.5" />
                      <span>Tampil di Dashboard</span>
                    </div>
                    <p className="text-[10px] text-stone-500 dark:text-stone-400 mt-1 leading-tight">
                      Langsung muncul di dashboard beranda &amp; halaman roadmap publik untuk di-vote user.
                    </p>
                  </button>

                  <button
                    type="button"
                    onClick={() => setRoadmapIsDraft(true)}
                    className={`p-2.5 rounded-xl text-left border transition-all cursor-pointer ${
                      roadmapIsDraft
                        ? 'bg-amber-50 dark:bg-amber-950/40 border-amber-500 text-amber-900 dark:text-amber-100 shadow-xs ring-1 ring-amber-500'
                        : 'bg-white dark:bg-emerald-950/60 border-stone-200 dark:border-emerald-800 text-stone-600 dark:text-stone-400 hover:border-amber-300'
                    }`}
                  >
                    <div className="font-bold text-xs flex items-center gap-1.5 text-amber-800 dark:text-amber-300">
                      <EyeOff className="w-3.5 h-3.5" />
                      <span>Simpan Sebagai Draf</span>
                    </div>
                    <p className="text-[10px] text-stone-500 dark:text-stone-400 mt-1 leading-tight">
                      Tersimpan di panel admin saja. Disembunyikan dari dashboard dan pengguna.
                    </p>
                  </button>
                </div>
              </div>

              {/* Form Action Buttons */}
              <div className="pt-3 border-t border-stone-100 dark:border-emerald-900/50 flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setIsRoadmapModalOpen(false)}
                  className="px-4 py-2 rounded-xl border border-stone-200 dark:border-emerald-800 text-stone-600 dark:text-stone-300 text-xs font-bold hover:bg-stone-100 dark:hover:bg-emerald-900/50 cursor-pointer"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  className={`px-5 py-2 rounded-xl text-white text-xs font-bold shadow-md transition-all cursor-pointer flex items-center gap-1.5 ${
                    roadmapIsDraft ? 'bg-amber-600 hover:bg-amber-700' : 'bg-emerald-800 hover:bg-emerald-700'
                  }`}
                >
                  <Check className="w-4 h-4" />
                  <span>
                    {editingRoadmapId
                      ? (roadmapIsDraft ? 'Simpan Perubahan (Draf)' : 'Simpan Perubahan')
                      : (roadmapIsDraft ? 'Simpan sebagai Draf' : 'Terbitkan Inovasi')}
                  </span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

    </div>
  );
}
