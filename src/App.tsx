// @ts-nocheck
import {CompetitionNotice, Leaderboard, vocabModes, submitCompetition} from './Competition';
import {playArcadeSound,speakLearningWord} from './ArcadeSound';
import {studentLogin} from './StudentAccount';
import {useAnswerDraft} from './useAnswerDraft';
import {contentSignature} from './CloudDraft';
import './teacher-results.css';
import TestNavigation from './TestNavigation';
import './rainbow-grammar.css';
import './magical-world.css';
import './teacher-studio.css';
import './teacher-pro.css';
import './aurora-navigation.css';
import './world-navigation.css';
import './premium-learning-ui.css';
import './learning-playground.css';
import {useSmartCloud} from './SmartCloud';
import {lazy,Suspense} from 'react';
import { recordStudyOutcome } from './smart-learning-engine';
import { useState, useEffect, useRef } from 'react';
import {
  BookOpen,
  Plus,
  Trash2,
  Edit,
  Play,
  Trophy,
  CheckCircle,
  XCircle,
  RotateCw,
  Volume2,
  Sparkles,
  ArrowRight,
  ArrowLeft,
  Award,
  Clock,
  Star,
  BarChart2,
  BarChart3,
  Copy,
  Share2,
  Check,
  RefreshCw,
  Grid,
  HelpCircle,
  Key,
  UserCheck,
  Eye,
  Upload,
  Search,
} from 'lucide-react';
import { QRCodeSVG } from 'qrcode.react';
import ArcadeStudentHome from './ArcadeStudentHome';
import { ArcadePlayerHub, ArcadeCompanion, getStudentProfileSyncStatus } from './ArcadeRewards';
import { AvatarIdentity } from './AvatarArt';
import { awardPracticeXP } from './ArcadeRewards';
import {celebrateCompletion} from './LivingAvatar';
import { LearningAnalytics } from './LearningAnalytics';
import { initializeApp } from 'firebase/app';
import { 
  getAuth,
  signInWithEmailAndPassword,
  signOut,
  onAuthStateChanged
} from 'firebase/auth';
import {
  getFirestore,
  collection,
  doc,
  getDoc,
  getDocs,
  setDoc,
  addDoc,
  updateDoc,
  runTransaction,
  deleteDoc,
  onSnapshot,
  query,
  where
} from 'firebase/firestore';

const TeacherRewards=lazy(()=>import('./TeacherRewards'));
const LearningExperience=lazy(()=>import('./LearningExperience'));
const TeacherInsights=lazy(()=>import('./TeacherInsights'));
const SmartLearning=lazy(()=>import('./SmartLearning'));
const TreasureHunt=lazy(()=>import('./TreasureHunt'));
const WordCafe=lazy(()=>import('./WordCafe'));
const NomNom=lazy(()=>import('./NomNom'));
const GrammarPractice=lazy(()=>import('./GrammarPractice'));
const ArcadeMiniGames=lazy(()=>import('./ArcadeMiniGames').then(m=>({default:m.ArcadeMiniGames})));

// For Firebase JS SDK v7.20.0 and later, measurementId is optional
const firebaseConfig = {
  apiKey: "AIzaSyCGLEoKvUovc0jTL5dWzSviJSWyuMfG2Bo",
  authDomain: "vocabmaster-2b35b.firebaseapp.com",
  projectId: "vocabmaster-2b35b",
  storageBucket: "vocabmaster-2b35b.firebasestorage.app",
  messagingSenderId: "526077722044",
  appId: "1:526077722044:web:b8fea3e0f7cc385977bfb9",
  measurementId: "G-JJFZ6D0RR1"
};

// Danh sách Lớp / Nhóm mặc định


const app = initializeApp(firebaseConfig);
const auth = getAuth(app);
const db = getFirestore(app);
const appId = typeof __app_id !== 'undefined' ? __app_id : 'vocab-master-app';
const playAudioFeedback = (type) => playArcadeSound(type==='incorrect'?'wrong':type==='flip'?'tap':type==='correct'?'correct':'tap');
const speakWord = (text,lang='en-US') => speakLearningWord(text,lang);

export default function App() {
  const [user, setUser] = useState(null);
  const [mode, setMode] = useState('student'); // 'student', 'teacher-login', or 'teacher'
  const [teacherEmail, setTeacherEmail] = useState('');
  const [teacherPassword, setTeacherPassword] = useState('');
  const [teacherLoginError, setTeacherLoginError] = useState('');
  const [isTeacherLoggedIn, setIsTeacherLoggedIn] = useState(false);
  const [sets, setSets] = useState([]);
  const [selectedSetId, setSelectedSetId] = useState('');
  const [vocabTests, setVocabTests] = useState([]);
  const [vocabTestResults, setVocabTestResults] = useState([]);
const [testEnabled, setTestEnabled] = useState(false);
  const [setGroups, setSetGroups] = useState([]);
  const [groupOptions, setGroupOptions] = useState([
  'Stage 1',
  'Stage 2',
  'Stage 3',
  'Stage 4',
  'Stage 5'
]);
const GROUPS_DOC_ID = 'vocab_groups';
const groupsRef = () => doc(db, 'artifacts', appId, 'public', 'data', 'config', GROUPS_DOC_ID);

const handleAddGroupName = async (rawName) => {
  const name = String(rawName || '').trim();
  if (!name || name.length > 80) throw new Error('Nhập tên nhóm từ 1 đến 80 ký tự.');
  const updatedGroups = await runTransaction(db, async (tx) => {
    const ref = groupsRef();
    const snap = await tx.get(ref);
    const current = Array.isArray(snap.data()?.groups) ? snap.data().groups : groupOptions;
    if (current.some(group => String(group).trim().toLocaleLowerCase('vi') === name.toLocaleLowerCase('vi'))) throw new Error('Lớp / nhóm này đã tồn tại.');
    const next = [...current, name];
    tx.set(ref, { groups: next, updatedAt: Date.now() }, { merge: true });
    return next;
  });
  setGroupOptions(updatedGroups);
  return name;
};

// Never remove a group from a student's access list or an existing lesson as a side effect.
const handleDeleteGroup = async (groupName) => {
  const [students, vocabulary, grammar, tests] = await Promise.all([
    getDocs(collection(db, 'roster')),
    getDocs(collection(db, 'artifacts', appId, 'public', 'data', 'vocab_sets')),
    getDocs(collection(db, 'artifacts', appId, 'public', 'data', 'grammar_packs')),
    getDocs(collection(db, 'artifacts', appId, 'public', 'data', 'vocab_tests'))
  ]);
  const matches = value => String(value || '').trim().toLocaleLowerCase('vi') === String(groupName).trim().toLocaleLowerCase('vi');
  const usesGroup = data => (Array.isArray(data.groups) && data.groups.some(matches)) || matches(data.stage);
  const studentCount = students.docs.filter(d => Array.isArray(d.data().stages) && d.data().stages.some(matches)).length;
  const vocabCount = vocabulary.docs.filter(d => usesGroup(d.data())).length;
  const grammarCount = grammar.docs.filter(d => usesGroup(d.data())).length;
  const testCount = tests.docs.filter(d => usesGroup(d.data())).length;
  if (studentCount || vocabCount || grammarCount || testCount) {
    throw new Error(`Nhóm đang được sử dụng: ${studentCount} học sinh, ${vocabCount} bộ từ, ${grammarCount} bộ ngữ pháp, ${testCount} bài kiểm tra. Hãy chuyển sang nhóm khác trước khi xóa.`);
  }
  const updatedGroups = await runTransaction(db, async tx => {
    const ref = groupsRef();
    const snap = await tx.get(ref);
    const current = Array.isArray(snap.data()?.groups) ? snap.data().groups : groupOptions;
    const next = current.filter(group => group !== groupName);
    tx.set(ref, { groups: next, updatedAt: Date.now() }, { merge: true });
    return next;
  });
  setGroupOptions(updatedGroups);
  setSetGroups(prev => prev.filter(group => group !== groupName));
  setRosterStages(prev => prev.filter(group => group !== groupName));
};
  const [selectedStudent, setSelectedStudent] = useState('');
const [dateFrom, setDateFrom] = useState('');
const [dateTo, setDateTo] = useState('');
const [selectedResultIds, setSelectedResultIds] = useState<string[]>([]);
  const sharedSetId = new URLSearchParams(window.location.search).get('set');
  useEffect(() => {
  if (sharedSetId) {
    setSelectedSetId(sharedSetId);
    setMode('student');
    setActiveStudyMode('menu');
  }
}, [sharedSetId]);

  const [results, setResults] = useState([]);
  
  // Student state
  const [studentName, setStudentName] = useState(() => localStorage.getItem('vocab_student_name') || '');
  const [studentCode, setStudentCode] = useState(() => localStorage.getItem('vocab_student_code') || '');
  const [loginCode,setLoginCode]=useState('');
  const [studentLoginBusy,setStudentLoginBusy]=useState(false);
  const [studentLoginError,setStudentLoginError]=useState('');
  const [authReady,setAuthReady]=useState(false);
  const [sessionStudent,setSessionStudent]=useState('');
const [studentClass, setStudentClass] = useState('');
const [isStudentVerified, setIsStudentVerified] = useState(false);
const [studentStages, setStudentStages] = useState([]);
const [roster, setRoster] = useState([]);
  const [rosterName, setRosterName] = useState('');
  const [rosterCode, setRosterCode] = useState('');
  const [rosterClass, setRosterClass] = useState('');
  const [rosterStages, setRosterStages] = useState([]);
  const [editingRosterCode, setEditingRosterCode] = useState('');
// Roster import
const [importedStudents, setImportedStudents] = useState([]);
const [importError, setImportError] = useState('');
const [isImporting, setIsImporting] = useState(false);
const rosterImportLock = useRef(false);

// Vocabulary import
const [isImportingVocabulary, setIsImportingVocabulary] = useState(false);
const [importedTerms, setImportedTerms] = useState([]);
const [vocabImportError, setVocabImportError] = useState('');

  useEffect(()=>{if(!user||!isTeacherLoggedIn){setRoster([]);return;}return onSnapshot(collection(db,'roster'),snap=>setRoster(snap.docs.map(d=>({id:d.id,...d.data()}))),error=>console.error('Load roster error',error));},[user,isTeacherLoggedIn]);

  // Add or edit a student
  const handleRosterFileChange = async (e) => {
  const file = e.target.files?.[0];

  if (!file) return;

  setVocabImportError('');
  setImportedStudents([]);

  try {
    const data = await file.arrayBuffer();
    const XLSX = await import('xlsx');
    const workbook = XLSX.read(data, { type: 'array' });
    const firstSheet = workbook.Sheets[workbook.SheetNames[0]];

    const rows = XLSX.utils.sheet_to_json(firstSheet, {
      defval: '',
      raw: false
    });

    if (rows.length === 0) {
      setVocabImportError('File không có dữ liệu học sinh.');
      return;
    }

    const students = rows.map((row, index) => {
      const normalizedRow = {};

      Object.keys(row).forEach((key) => {
        normalizedRow[
          String(key).trim().toLowerCase()
        ] = String(row[key] ?? '').trim();
      });

      return {
        rowNumber: index + 2,
        code:
          normalizedRow['mã học sinh'] ||
          normalizedRow['ma hoc sinh'] ||
          normalizedRow['code'] ||
          normalizedRow['studentcode'] ||
          '',
        name:
          normalizedRow['họ và tên'] ||
          normalizedRow['ho va ten'] ||
          normalizedRow['họ tên'] ||
          normalizedRow['ho ten'] ||
          normalizedRow['name'] ||
          '',
        className:
          normalizedRow['lớp'] ||
          normalizedRow['lop'] ||
          normalizedRow['class'] ||
          normalizedRow['classname'] ||
          '',
        stages: String(
          normalizedRow['stage'] || normalizedRow['stages'] ||
          normalizedRow['stage(s)'] || normalizedRow['giai đoạn'] ||
          normalizedRow['giai doan'] || ''
        ).split(/[;,]/).map((value) => value.trim()).filter(Boolean).map((value) => {
          const match = value.match(/stage\s*([1-5])/i) || value.match(/^([1-5])$/);
          return match ? `Stage ${match[1]}` : value;
        })
      };
    });

    const validStudents = students.filter(
      (student) => student.code && student.name && student.className
    );

    if (validStudents.length === 0) {
      setVocabImportError(
        'Không tìm thấy dữ liệu hợp lệ. Cần các cột: Mã học sinh, Họ và tên, Lớp; thêm cột Stage (Stage 1–Stage 5) để gán nội dung học tập.'
      );
      return;
    }

    setImportedStudents(validStudents);

    if (validStudents.length < students.length) {
      setVocabImportError(
        `Có ${students.length - validStudents.length} dòng thiếu mã học sinh, họ tên hoặc lớp. Những dòng này sẽ không được nhập.`
      );
    }
  } catch (error) {
    console.error('Read roster file error:', error);
    setVocabImportError('Không đọc được file. Hãy thử dùng file Excel .xlsx hoặc CSV.');
  } finally {
    e.target.value = '';
  }
};
const handleImportRosterStudents = async () => {
  if (rosterImportLock.current) return;
  if (importedStudents.length === 0) {
    alert('Vui lòng chọn file và kiểm tra danh sách trước.');
    return;
  }

  rosterImportLock.current = true;
  setIsImporting(true);

  try {
    // Lấy danh sách mã học sinh đã có
    const snapshot = await getDocs(collection(db, 'roster'));

    const existingCodes = new Set(
      snapshot.docs.map((studentDoc) => studentDoc.id.toUpperCase())
    );

    const seenCodes = new Set();
    let importedCount = 0;
    let skippedCount = 0;

    for (const student of importedStudents) {
      const code = String(student.code).trim();
      const normalizedCode = code.toUpperCase();

      // Bỏ qua mã trùng trong Firestore hoặc trong file
      if (
        existingCodes.has(normalizedCode) ||
        seenCodes.has(normalizedCode)
      ) {
        skippedCount++;
        continue;
      }

      seenCodes.add(normalizedCode);

      await setDoc(doc(db, 'roster', code), {
        code,
        name: String(student.name).trim(),
        className: String(student.className).trim(),
        stages: Array.isArray(student.stages) ? student.stages.filter((stage) => groupOptions.includes(stage)) : [],
        updatedAt: Date.now()
      });

      existingCodes.add(normalizedCode);
      importedCount++;
    }

    // Tải lại danh sách học sinh sau khi nhập
    const updatedSnapshot = await getDocs(collection(db, 'roster'));

    setRoster(
      updatedSnapshot.docs.map((studentDoc) => ({
        id: studentDoc.id,
        ...studentDoc.data()
      }))
    );

    setImportedStudents([]);

    alert(
      `Hoàn tất nhập danh sách!\n\n` +
      `Thêm thành công: ${importedCount} học sinh\n` +
      `Bỏ qua do trùng mã: ${skippedCount} học sinh`
    );
  } catch (error) {
    console.error('Import roster error:', error);
    alert(
      'Không thể nhập danh sách. Vui lòng kiểm tra kết nối và quyền truy cập Firestore.'
    );
  } finally {
    rosterImportLock.current = false;
    setIsImporting(false);
  }
};
  const handleSaveRosterStudent = async (e) => {
    e.preventDefault();

    const code = rosterCode.trim();
    const name = rosterName.trim();
    const className = rosterClass.trim();

if (!code || !name || !className || rosterStages.length === 0) {
  alert('Vui lòng nhập đầy đủ mã học sinh, họ tên, lớp và ít nhất một Stage.');
  return;
}

    try {
      const studentRef = doc(db, 'roster', editingRosterCode || code);

      if (!editingRosterCode) {
        const existingStudent = await getDoc(studentRef);

        if (existingStudent.exists()) {
          alert('Mã học sinh này đã tồn tại. Vui lòng nhập mã khác.');
          return;
        }
      }

      await setDoc(studentRef, {
  code: editingRosterCode || code,
  name,
  className,
  stages: rosterStages,
  updatedAt: Date.now()
}, { merge: true });

      const snapshot = await getDocs(collection(db, 'roster'));
      setRoster(
        snapshot.docs.map((studentDoc) => ({
          id: studentDoc.id,
          ...studentDoc.data()
        }))
      );

      setRosterName('');
      setRosterCode('');
      setRosterClass('');
      setRosterStages([]);
      setEditingRosterCode('');

      alert('Đã lưu thông tin học sinh!');
    } catch (error) {
      console.error('Save roster error:', error);
      alert('Không thể lưu học sinh. Hãy kiểm tra quyền truy cập Firestore.');
    }
  };

  // Prepare student information for editing
  const handleEditRosterStudent = (student) => {
    setEditingRosterCode(student.id);
    setRosterCode(student.id);
    setRosterName(student.name || '');
    setRosterClass(student.className || '');
    setRosterStages(student.stages || []);
  };

  // Delete a student
  const handleDeleteRosterStudent = async (code) => {
    if (!window.confirm(`Bạn có chắc muốn xóa học sinh ${code} khỏi roster?`)) {
      return;
    }

    try {
      await deleteDoc(doc(db, 'roster', code));
      setRoster((previousRoster) =>
        previousRoster.filter((student) => student.id !== code)
      );
      alert('Đã xóa học sinh khỏi roster.');
    } catch (error) {
      console.error('Delete roster error:', error);
      alert('Không thể xóa học sinh. Hãy kiểm tra quyền truy cập Firestore.');
    }
  };
  const [activeStudyMode, setActiveStudyMode] = useState('menu'); // 'menu', 'flashcards', 'quiz', 'matching', 'spelling', 'completed'
  useSmartCloud(db,appId,isStudentVerified?studentCode:'');
  const [showStudentProgress, setShowStudentProgress] = useState(false);
  const [latestScoreData, setLatestScoreData] = useState(null);
  const [resumePrompt, setResumePrompt] = useState<{
  mode: string;
  progress: number;
  total: number;
} | null>(null);
  const saveVocabularyProgress = (
  mode: string,
  progress: number,
  total: number,
  data: Record<string, unknown>
) => {
  if (!studentCode) return;

  const progressData = {
    mode,
    progress,
    total,
    data,
    updatedAt: Date.now(),
  };

  localStorage.setItem(
    `vocabmaster_progress_${studentCode}`,
    JSON.stringify(progressData)
  );
};
const getVocabularyProgress = () => {
  if (!studentCode) return null;

  try {
    const saved = localStorage.getItem(
      `vocabmaster_progress_${studentCode}`
    );

    if (!saved) return null;

    return JSON.parse(saved);
  } catch {
    return null;
  }
};
const clearVocabularyProgress = () => {
  if (!studentCode) return;

  localStorage.removeItem(
    `vocabmaster_progress_${studentCode}`
  );
};
  // Form State for creating/editing sets
  const [isCreatingSet, setIsCreatingSet] = useState(false);
  const [editingSetId, setEditingSetId] = useState(null);
  const [setTitle, setSetTitle] = useState('');
  const [setDescription, setSetDescription] = useState('');
  const [terms, setTerms] = useState([
  {
    id: '1',
    term: 'Hello',
    meaning: 'Xin chào',
    example: 'Hello, how are you?',
  imageUrl: ''
  },
  {
    id: '2',
    term: 'Vocabulary',
    meaning: 'Từ vựng',
    example: 'Learning vocabulary is fun.',
  imageUrl: ''
  },
  {
    id: '3',
    term: 'Teacher',
    meaning: 'Giáo viên',
    example: 'Our teacher is very supportive.',
  imageUrl: ''
  },
  {
    id: '4',
    term: 'Student',
    meaning: 'Học sinh',
    example: 'The student studies hard.',
  imageUrl: ''
  }
]);
 
  const [copiedLink, setCopiedLink] = useState(false);
const verifyStudentCode = async () => {
  if(studentLoginBusy)return;
  const code=loginCode.trim();
  if(!code||code.length>128){setStudentLoginError('Vui lòng nhập mã học sinh.');return;}
  setStudentLoginBusy(true);setStudentLoginError('');
  try { await studentLogin(auth,code);setLoginCode(''); }
  catch(error){setStudentLoginError(error?.message||'Không đăng nhập được.');}
  finally{setStudentLoginBusy(false);}
};
const logoutAccount=async()=>{
  // Do not clear the active session UI if Firebase sign-out fails.
  await signOut(auth);
  setIsStudentVerified(false);setSessionStudent('');setIsTeacherLoggedIn(false);setMode('student');setActiveStudyMode('menu');setLoginCode('');setStudentLoginError('');setStudentName('');setStudentClass('');setStudentStages([]);setStudentCode('');setLatestScoreData(null);
  // Retain per-student profiles, pending reward operations and learning drafts.
  for(const k of ['vocab_student_code','vocab_student_name','vocab_student_class']){try{localStorage.removeItem(k)}catch{/* authentication is already signed out */}}
};
  const handleTeacherLogin = async (e) => {
  e.preventDefault();

  setTeacherLoginError('');

  try {
    await signInWithEmailAndPassword(
      auth,
      teacherEmail.trim(),
      teacherPassword
    );

    setTeacherPassword('');
  } catch (error) {
    console.error('Teacher login error:', error);
    setTeacherLoginError('Email hoặc mật khẩu không đúng.');
  }
};
useEffect(()=>{
 let generation=0;let stopRoster=null;
 const unsubscribe=onAuthStateChanged(auth,async currentUser=>{
   const g=++generation;stopRoster?.();stopRoster=null;
   setUser(null);setIsStudentVerified(false);setSessionStudent('');setIsTeacherLoggedIn(false);setResults([]);setVocabTestResults([]);setSets([]);setVocabTests([]);setAuthReady(false);
   try{
     if(!currentUser||currentUser.isAnonymous){setMode(m=>m==='teacher'?'student':m);setActiveStudyMode('menu');if(currentUser?.isAnonymous)await signOut(auth);return;}
     const claims=(await currentUser.getIdTokenResult()).claims;if(g!==generation)return;
     if(typeof claims.studentCode==='string'){
       const code=claims.studentCode;const r=doc(db,'roster',code);const snap=await getDoc(r);if(g!==generation)return;
       if(!snap.exists()||snap.data().authUid!==currentUser.uid||snap.data().accountReady!==true||snap.data().accountScheme!=='roster-code-v1')throw Error('Phiên học sinh đã hết hiệu lực.');
       const apply=s=>{if(g!==generation)return;const d=s.data();if(!s.exists()||d.authUid!==currentUser.uid||d.accountReady!==true||d.accountScheme!=='roster-code-v1'){void signOut(auth);return;}setStudentCode(code);setSessionStudent(code);setStudentName(d.name||'');setStudentClass(d.className||'');setStudentStages(d.stages||[]);setIsStudentVerified(true);localStorage.setItem('vocab_student_code',code);};
       apply(snap);setMode('student');setActiveStudyMode('menu');setUser(currentUser);
       stopRoster=onSnapshot(r,apply,()=>{if(g===generation)void signOut(auth)});
     }else{
       const teacher=await getDoc(doc(db,'teachers',currentUser.uid));if(g!==generation)return;
       if(!teacher.exists())throw Error('Tài khoản không có quyền giáo viên.');
       setIsTeacherLoggedIn(true);setMode('teacher');setUser(currentUser);
     }
     try{const groups=await getDoc(doc(db,'artifacts',appId,'public','data','config',GROUPS_DOC_ID));if(g===generation&&Array.isArray(groups.data()?.groups))setGroupOptions(groups.data().groups);}catch(error){console.error('Không tải được nhóm',error);}
   }catch(error){if(g===generation){setStudentLoginError('Bạn cần đăng nhập lại.');setTeacherLoginError('Không xác thực được quyền giáo viên.');await signOut(auth);}}
   finally{if(g===generation)setAuthReady(true);}
 });
 return()=>{generation++;stopRoster?.();unsubscribe();};
},[]);
useEffect(() => {
  if (!user) return;

  // =========================
  // LOAD VOCABULARY SETS
  // Students + Teachers
  // =========================
  const setsRef = collection(
    db,
    'artifacts',
    appId,
    'public',
    'data',
    'vocab_sets'
  );

  
  // =========================
  // LOAD VOCABULARY TESTS
  // =========================
  const testsRef = collection(
    db,
    'artifacts',
    appId,
    'public',
    'data',
    'vocab_tests'
  );

  const unsubTests = onSnapshot(
    testsRef,
    (snapshot) => {
      const testsData = [];

      snapshot.forEach((testDoc) => {
        testsData.push({
          id: testDoc.id,
          ...testDoc.data()
        });
      });

      setVocabTests(testsData);
    },
    (error) => {
      console.error('Error fetching vocabulary tests:', error);
    }
  );
  // =========================
  // LOAD VOCABULARY TEST RESULTS
  // =========================
  const testResultsRef = collection(
    db,
    'artifacts',
    appId,
    'public',
    'data',
    'vocab_test_results'
  );

  const unsubTestResults = isTeacherLoggedIn ? onSnapshot(
    testResultsRef,
    (snapshot) => {
      const resultsData = [];

      snapshot.forEach((resultDoc) => {
        resultsData.push({
          id: resultDoc.id,
          ...resultDoc.data()
        });
      });

      setVocabTestResults(resultsData);
    },
    (error) => {
      console.error('Error fetching vocabulary test results:', error);
    }
  ) : () => {};
  const unsubSets = onSnapshot(
    setsRef,
    (snapshot) => {
      const setsData = [];

      snapshot.forEach((setDoc) => {
        setsData.push({
          id: setDoc.id,
          ...setDoc.data()
        });
      });

      setSets(setsData);

      if (
        setsData.length > 0 &&
        !selectedSetId &&
        !sharedSetId
      ) {
        setSelectedSetId(setsData[0].id);
      }
    },
    (error) => {
      console.error('Error fetching sets:', error);
    }
  );

  // =========================
  // LOAD STUDENT RESULTS
  // TEACHER ONLY
  // =========================
  let unsubResults = null;

  if (isTeacherLoggedIn) {
    const resultsRef = collection(
      db,
      'artifacts',
      appId,
      'public',
      'data',
      'vocab_results'
    );

    unsubResults = onSnapshot(
      resultsRef,
      (snapshot) => {
        const resultsData = [];

        snapshot.forEach((doc) => {
          resultsData.push({
            id: doc.id,
            ...doc.data()
          });
        });

        // Sort by date descending
        resultsData.sort(
          (a, b) =>
            new Date(b.timestamp || 0) -
            new Date(a.timestamp || 0)
        );

        setResults(resultsData);
      },
      (error) => {
        console.error("Error fetching results:", error);
      }
    );
  } else {
    // Student does not read the results collection
    setResults([]);
  }

  
  return () => {
    unsubSets();
    unsubTests();
    unsubTestResults();

    if (unsubResults) {
      unsubResults();
    }
  };

}, [user, isTeacherLoggedIn]);

  // Selected Set Details
  const studentSets =
  isStudentVerified && studentStages.length > 0
    ? sets.filter((set) =>
        (set.groups || []).some((group) =>
          studentStages.includes(group)
        )
      )
    : [];

const activeSet =
  studentSets.find((s) => s.id === selectedSetId) ||
  (studentSets.length > 0 ? studentSets[0] : null);

  const handleVocabularyImport = (event) => {
  const file = event.target.files?.[0];

  if (!file) return;

  setVocabImportError('');
  setImportedTerms([]);

  const reader = new FileReader();

  reader.onload = async (e) => {
    try {
      const data = new Uint8Array(e.target.result);
      const XLSX = await import('xlsx');
    const workbook = XLSX.read(data, { type: 'array' });

      const firstSheetName = workbook.SheetNames[0];

      if (!firstSheetName) {
        throw new Error('Không tìm thấy sheet trong file Excel.');
      }

      const worksheet = workbook.Sheets[firstSheetName];

      const rows = XLSX.utils.sheet_to_json(worksheet, {
        defval: '',
        raw: false
      });

      if (!rows.length) {
        throw new Error('File Excel không có dữ liệu.');
      }

      const normalizedTerms = rows
        .map((row, index) => {
          const normalizedRow = {};

          Object.entries(row).forEach(([key, value]) => {
            const normalizedKey = String(key)
              .trim()
              .toLowerCase()
              .normalize('NFD')
              .replace(/[\u0300-\u036f]/g, '')
              .replace(/[^a-z0-9]/g, '');

            normalizedRow[normalizedKey] = String(
              value ?? ''
            ).trim();
          });

          const term =
            normalizedRow['tu'] ||
            normalizedRow['tuvung'] ||
            normalizedRow['vocabulary'] ||
            normalizedRow['term'] ||
            '';

          const meaning =
            normalizedRow['nghiatv'] ||
            normalizedRow['nghiatiengviet'] ||
            normalizedRow['meaning'] ||
            normalizedRow['vietnamesemeaning'] ||
            '';

          const example =
            normalizedRow['vidu'] ||
            normalizedRow['example'] ||
            '';

          return {
            id: `import-${Date.now()}-${index}`,
            term,
            meaning,
            example
          };
        })
        .filter((item) => item.term);

      if (!normalizedTerms.length) {
        throw new Error(
          'Không tìm thấy cột "Từ". Vui lòng kiểm tra tên cột trong file Excel.'
        );
      }

      setImportedTerms(normalizedTerms);
      setIsImportingVocabulary(true);

    } catch (error) {
      console.error('Vocabulary import error:', error);

      setVocabImportError(
        error.message ||
        'Không thể đọc file Excel. Vui lòng kiểm tra lại.'
      );
    }
  };

  reader.readAsArrayBuffer(file);

  // Cho phép chọn lại cùng một file
  event.target.value = '';
};
  const handleAddTermRow = () => {
  setTerms([
    ...terms,
    {
      id: Date.now().toString(),
      term: '',
      meaning: '',
      example: '',
      imageUrl: ''
    }
  ]);
};
const handleTermImageUpload = (_termId: string, file: File) => {
  if (file) alert('Tải ảnh trực tiếp chưa được cấu hình. Vui lòng dán link ảnh vào ô bên dưới.');
};
  const handleTermChange = (id, field, value) => {
    setTerms(terms.map(t => t.id === id ? { ...t, [field]: value } : t));
  };

  const handleRemoveTermRow = (id) => {
    if (terms.length <= 2) {
      alert("Bộ từ vựng cần có ít nhất 2 từ!");
      return;
    }
    setTerms(terms.filter(t => t.id !== id));
  };

  const handleSaveSet = async (e) => {
    e.preventDefault();
    if (!setTitle.trim()) return alert("Vui lòng nhập tên bộ từ vựng!");
    
const validTerms = terms.filter(
  t => t.term.trim()
);    
if (validTerms.length < 2) 
  return alert("Cần ít nhất 2 từ hợp lệ!");

    try {
    
const setPayload = {
  title: setTitle,
  description: setDescription,
  groups: setGroups,
  terms: validTerms,
  testEnabled: testEnabled,
  createdAt: new Date().toISOString(),
  author: 'Teacher'
};

      if (editingSetId) {
        const docRef = doc(db, 'artifacts', appId, 'public', 'data', 'vocab_sets', editingSetId);
        await updateDoc(docRef, setPayload);
      } else {
        const colRef = collection(db, 'artifacts', appId, 'public', 'data', 'vocab_sets');
        const newDoc = await addDoc(colRef, setPayload);
        setSelectedSetId(newDoc.id);
      }

      // Reset form
      setSetTitle('');
      setSetDescription('');
      setSetGroups([]);
      setTerms([{ id: '1', term: '', example: '' }]);
      setIsCreatingSet(false);
      setEditingSetId(null);
    } catch (err) {
  console.error("Error saving vocabulary set:", err);
  alert(
    "Lỗi lưu bộ từ vựng:\n" +
    `Code: ${err?.code || 'unknown'}\n` +
    `Message: ${err?.message || 'unknown'}`
  );
}
  };

  const handleStartEditSet = (vocabSet) => {
    setEditingSetId(vocabSet.id);
    setSetTitle(vocabSet.title);
    setSetDescription(vocabSet.description || '');
    setSetGroups(vocabSet.groups || []);
    setTestEnabled(vocabSet.testEnabled ?? vocabTests.some(test => test.setId === vocabSet.id && test.enabled !== false));
    setTerms(vocabSet.terms || []);
    setIsCreatingSet(true);
  };

  const handleDeleteSet = async (setId) => {
    if (window.confirm("Bạn có chắc chắn muốn xóa bộ từ vựng này không?")) {
      try {
        await deleteDoc(doc(db, 'artifacts', appId, 'public', 'data', 'vocab_sets', setId));
        if (selectedSetId === setId) {
          setSelectedSetId('');
        }
      } catch (err) {
        console.error("Error deleting set:", err);
      }
    }
  };

  const handleSaveScore = async (scoreData) => {
  if (!isStudentVerified || !studentCode.trim()) {
    alert('Vui lòng xác nhận mã học sinh trước.');
    return;
  }

  if (!studentName.trim()) return;

  localStorage.setItem('vocab_student_code', studentCode);
  localStorage.setItem('vocab_student_name', studentName);
  localStorage.setItem('vocab_student_class', studentClass);
  if (activeSet && !scoreData.rewardHandled) awardPracticeXP(studentCode, activeSet.id, String(scoreData.mode || 'practice'), Number(scoreData.score || 0), Number(scoreData.total || 0), false, scoreData.rewardQuality);
  if (activeSet) recordStudyOutcome(studentCode, activeSet, scoreData);
  setLatestScoreData(scoreData);
  setActiveStudyMode('completed');

  if (!user || !activeSet) return;

  try {
    const today = new Date().toISOString().slice(0, 10);

    const mode = scoreData.mode || 'unknown';

    // 1 document = 1 student + 1 unit + 1 mode + 1 day
    const trackingId = [
      studentCode.trim(),
      activeSet.id,
      mode,
      today
    ]
      .join('_')
      .replace(/[^a-zA-Z0-9_-]/g, '_');

    const resultRef = doc(
      db,
      'artifacts',
      appId,
      'public',
      'data',
      'vocab_results',
      trackingId
    );

    const resultSnap = await getDoc(resultRef);

    const newScore = Number(scoreData.score || 0);
    const newTotal = Number(scoreData.total || 0);
    const newPercentage =
      newTotal > 0
        ? Math.round((newScore / newTotal) * 100)
        : 0;

    if (!resultSnap.exists()) {
      // First attempt today
      await setDoc(resultRef, {
        studentCode: studentCode.trim(),
        studentName: studentName.trim(),
        studentClass: studentClass || '',
        setId: activeSet.id,
        setTitle: activeSet.title,
        mode,
        date: today,

        attempts: 1,

        bestScore: newScore,
        bestTotal: newTotal,
        bestPercentage: newPercentage,

        ...(typeof scoreData.firstCorrect === "number" ? {lastFirstCorrect: scoreData.firstCorrect, lastSecondCorrect: scoreData.secondCorrect, lastMissed: scoreData.missed, lastHinted: scoreData.hinted} : {}),
        lastScore: newScore,
        lastTotal: newTotal,
        lastPercentage: newPercentage,

        totalTimeTakenSeconds: scoreData.timeSeconds || 0,

        timestamp: new Date().toISOString(),
        lastAttemptAt: new Date().toISOString()
      });
    } else {
      // Existing tracking record → increase attempt count
      const existing = resultSnap.data();

      const existingBestPercentage =
        Number(existing.bestPercentage || 0);

      const shouldUpdateBest =
        newPercentage > existingBestPercentage;

      await updateDoc(resultRef, {
        attempts: Number(existing.attempts || 0) + 1,

        ...(shouldUpdateBest
          ? {
              bestScore: newScore,
              bestTotal: newTotal,
              bestPercentage: newPercentage
            }
          : {}),

        ...(typeof scoreData.firstCorrect === "number" ? {lastFirstCorrect: scoreData.firstCorrect, lastSecondCorrect: scoreData.secondCorrect, lastMissed: scoreData.missed, lastHinted: scoreData.hinted} : {}),
        lastScore: newScore,
        lastTotal: newTotal,
        lastPercentage: newPercentage,

        totalTimeTakenSeconds:
          Number(existing.totalTimeTakenSeconds || 0) +
          Number(scoreData.timeSeconds || 0),

        lastAttemptAt: new Date().toISOString(),
        timestamp: new Date().toISOString()
      });
    }
    submitCompetition(db, appId, studentCode, 'vocab_results', trackingId);

  } catch (err) {
    console.error("Error saving tracking:", err);
    alert("Chưa lưu được kết quả. Bạn hãy kiểm tra kết nối và thử lại nhé.");
  }
};

  const copyShareLink = () => {
  if (!selectedSetId) return;

  const url = new URL(window.location.href);
  url.searchParams.set('set', selectedSetId);

  navigator.clipboard.writeText(url.toString());

  setCopiedLink(true);
  setTimeout(() => setCopiedLink(false), 2000);
};

  return (
    <div className="min-h-screen bg-slate-50 text-slate-800 flex flex-col font-sans">
      {/* Top Navbar */}
      <header className="vm-aurora-nav" data-role={mode === 'student' ? 'student' : 'teacher'}>
        <div className="vm-aurora-inner">
          <button type="button" className="vm-aurora-brand" onClick={() => setActiveStudyMode('menu')}>
            <span className="vm-aurora-logo"><BookOpen className="w-6 h-6" /><i aria-hidden="true">✦</i></span>
            <span className="vm-aurora-wordmark"><strong>Vocab<span>Master</span></strong><small>LEARN · PLAY · SHINE</small></span>
          </button>
          <div className="vm-aurora-art" aria-hidden="true"><span className="vm-aurora-orbit"/><span className="vm-aurora-gem">💎</span><span className="vm-aurora-rocket">🚀</span><span className="vm-aurora-star">🌟</span><span className="vm-aurora-spark">✦</span><span className="vm-aurora-spark second">✧</span></div>
          <div className="vm-aurora-switch" role="group" aria-label="Chọn vai trò">
            <button type="button" aria-pressed={mode === 'student'} onClick={() => { if(isTeacherLoggedIn){void logoutAccount().catch(()=>alert('Chưa đăng xuất được. Vui lòng thử lại.'));}else{setMode('student');setActiveStudyMode('menu');} }}><span aria-hidden="true">🎮</span> Học sinh</button>
            <button type="button" aria-pressed={mode !== 'student'} onClick={() => { if (isTeacherLoggedIn) { setMode('teacher'); setIsCreatingSet(false); } else if(isStudentVerified){void logoutAccount().then(()=>setMode('teacher-login')).catch(()=>alert('Chưa đăng xuất được. Vui lòng thử lại.'));} else { setMode('teacher-login'); } }}><span aria-hidden="true">🎓</span> Giáo viên</button>
          </div>
        </div>
      </header>

      {/* Main Content Area */}
      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-6">
        <Suspense fallback={<div role="status" className="rounded-2xl bg-violet-50 p-6 text-center">✨ Đang mở hoạt động…</div>}>
       
        {!authReady ? <p role="status">Đang xác thực tài khoản…</p> : mode === 'teacher-login' ? (
  <TeacherLogin
    teacherEmail={teacherEmail}
    setTeacherEmail={setTeacherEmail}
    teacherPassword={teacherPassword}
    setTeacherPassword={setTeacherPassword}
    teacherLoginError={teacherLoginError}
    setTeacherLoginError={setTeacherLoginError}
    handleTeacherLogin={handleTeacherLogin}
    setMode={setMode}
  />
) : mode === 'teacher' ? (
          /* ================= TEACHER MODE ================= */
<>

<TeacherDashboard
  db={db}
  appId={appId}
  sets={sets}
  selectedSetId={selectedSetId}
  setSelectedSetId={setSelectedSetId}
  results={results}
  vocabTests={vocabTests}
  vocabTestResults={vocabTestResults}
  testEnabled={testEnabled}
  setTestEnabled={setTestEnabled}
  isCreatingSet={isCreatingSet}
  setIsCreatingSet={setIsCreatingSet}
  setTitle={setTitle}
  setSetTitle={setSetTitle}
  setDescription={setDescription}
  setSetDescription={setSetDescription}
  setGroups={setGroups}
setSetGroups={setSetGroups}
groupOptions={groupOptions}
handleDeleteGroup={handleDeleteGroup}
handleAddGroupName={handleAddGroupName}
  terms={terms}
  setTerms={setTerms}
  handleAddTermRow={handleAddTermRow}
  handleTermChange={handleTermChange}
  handleRemoveTermRow={handleRemoveTermRow}
  handleTermImageUpload={handleTermImageUpload}
  handleSaveSet={handleSaveSet}
  handleStartEditSet={handleStartEditSet}
  handleDeleteSet={handleDeleteSet}

  handleVocabularyImport={handleVocabularyImport}
  isImportingVocabulary={isImportingVocabulary}
  setIsImportingVocabulary={setIsImportingVocabulary}
  importedTerms={importedTerms}
  setImportedTerms={setImportedTerms}
  vocabImportError={vocabImportError}
  setVocabImportError={setVocabImportError}

  copyShareLink={copyShareLink}
  copiedLink={copiedLink}

  roster={roster}
  rosterName={rosterName}
  setRosterName={setRosterName}
  rosterCode={rosterCode}
  setRosterCode={setRosterCode}
  rosterClass={rosterClass}
  setRosterClass={setRosterClass}
  rosterStages={rosterStages}
setRosterStages={setRosterStages}
  editingRosterCode={editingRosterCode}
  setEditingRosterCode={setEditingRosterCode}
  handleSaveRosterStudent={handleSaveRosterStudent}
  handleEditRosterStudent={handleEditRosterStudent}
  handleDeleteRosterStudent={handleDeleteRosterStudent}

  importedStudents={importedStudents}
  setImportedStudents={setImportedStudents}
  importError={importError}
  setImportError={setImportError}
  isImporting={isImporting}
  handleRosterFileChange={handleRosterFileChange}
  handleImportRosterStudents={handleImportRosterStudents}
/>
</>
        ) : (
          /* ================= STUDENT MODE ================= */
          <StudentArea key={sessionStudent||'guest'}
            db={db}
            appId={appId}
            studentStages={studentStages}
            groupOptions={groupOptions}
            sets={studentSets}
            vocabTests={vocabTests}
            selectedSetId={selectedSetId}
            setSelectedSetId={setSelectedSetId}
            activeSet={activeSet}
            studentName={studentName}
            setStudentName={setStudentName}
            studentCode={studentCode}
studentClass={studentClass}
isStudentVerified={isStudentVerified}
verifyStudentCode={verifyStudentCode}
loginCode={loginCode} setLoginCode={setLoginCode} studentLoginBusy={studentLoginBusy} studentLoginError={studentLoginError}
            activeStudyMode={activeStudyMode}
            setActiveStudyMode={setActiveStudyMode}
            handleSaveScore={handleSaveScore}
            latestScoreData={latestScoreData}
          />
        )}
        </Suspense>
      </main>

      {/* Footer */}
<footer className="bg-white border-t border-slate-200 py-4 text-center text-xs text-slate-500 mt-auto">
  <p>
    VocabMaster &copy; {new Date().getFullYear()} - Nền tảng tự học từ vựng tương tác
  </p>

  <p className="mt-1 text-slate-400">
    Phát triển bởi <span className="font-semibold text-indigo-600">Bùi Quang Trung Hiếu</span> (@hieubqt)
  </p>
  {authReady && mode === 'student' && isStudentVerified && activeStudyMode === 'menu' && <StudentAccountMenu studentCode={studentCode} onLogout={logoutAccount}/>}
</footer>
    </div>
  );
}
// Small, intentionally unobtrusive account menu on the student home footer.
function StudentAccountMenu({studentCode,onLogout}:{studentCode:string;onLogout:()=>Promise<void>}) {
  const [busy,setBusy]=useState(false);
  const [error,setError]=useState('');
  const lock=useRef(false);
  const requestLogout=async()=>{
    if(lock.current)return;
    const synced=getStudentProfileSyncStatus(studentCode)==='synced' && navigator.onLine;
    const message=synced?'Bạn muốn đăng xuất tài khoản trên thiết bị này?':'Dữ liệu có thể chưa đồng bộ hết. Avatar, xu và tiến độ đang lưu trên thiết bị này vẫn được giữ lại. Bạn muốn đăng xuất ngay?';
    if(!window.confirm(message))return;
    lock.current=true;setBusy(true);setError('');
    try{await onLogout()}
    catch{setError('Chưa đăng xuất được. Vui lòng thử lại.')}
    finally{lock.current=false;setBusy(false)}
  };
  return <div className="mx-auto flex max-w-7xl justify-end px-4 sm:px-6">
    <details className="relative text-left">
      <summary aria-label="Tùy chọn tài khoản" title="Tùy chọn tài khoản" className="flex h-10 w-10 cursor-pointer list-none items-center justify-center rounded-lg text-slate-400 hover:bg-slate-100 hover:text-slate-600 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-500 [&::-webkit-details-marker]:hidden">
        <span aria-hidden="true" className="text-lg leading-none tracking-widest">···</span>
      </summary>
      <div className="absolute bottom-full right-0 z-30 mb-1 w-44 rounded-xl border border-slate-200 bg-white p-1.5 shadow-lg">
        <button type="button" disabled={busy} onClick={()=>void requestLogout()} className="w-full rounded-lg px-3 py-2.5 text-left text-sm font-medium text-slate-600 hover:bg-slate-100 focus-visible:outline-2 focus-visible:outline-indigo-500 disabled:opacity-60">{busy?'Đang đăng xuất…':'Đăng xuất'}</button>
        {error&&<p role="alert" className="px-3 py-1 text-xs text-rose-700">{error}</p>}
      </div>
    </details>
  </div>;
}
function TeacherLogin({
  teacherEmail,
  setTeacherEmail,
  teacherPassword,
  setTeacherPassword,
  teacherLoginError,
  setTeacherLoginError,
  handleTeacherLogin,
  setMode
}) {
  return (
    <div className="max-w-md mx-auto mt-16">
      <div className="bg-white rounded-2xl shadow-xl border border-slate-200 p-8">

        <div className="text-center mb-8">
          <div className="w-14 h-14 bg-indigo-100 text-indigo-600 rounded-2xl flex items-center justify-center mx-auto mb-4">
            <Key className="w-7 h-7" />
          </div>

          <h2 className="text-2xl font-bold text-slate-900">
            Đăng nhập Giáo viên
          </h2>

          <p className="text-sm text-slate-500 mt-2">
            Đăng nhập để quản lý các bộ từ vựng và kết quả học sinh.
          </p>
        </div>

        <form onSubmit={handleTeacherLogin} className="space-y-5">

          <div>
            <label className="block text-sm font-semibold text-slate-700 mb-2">
              Email
            </label>

            <input
              type="email"
              value={teacherEmail}
              onChange={(e) => setTeacherEmail(e.target.value)}
              placeholder="teacher@vocabmaster.com"
              className="w-full px-4 py-3 rounded-xl border border-slate-300 focus:outline-none focus:ring-2 focus:ring-indigo-500"
              required
            />
          </div>

          <div>
            <label className="block text-sm font-semibold text-slate-700 mb-2">
              Mật khẩu
            </label>

            <input
              type="password"
              value={teacherPassword}
              onChange={(e) => setTeacherPassword(e.target.value)}
              placeholder="Nhập mật khẩu"
              className="w-full px-4 py-3 rounded-xl border border-slate-300 focus:outline-none focus:ring-2 focus:ring-indigo-500"
              required
            />
          </div>

          {teacherLoginError && (
            <div className="bg-red-50 text-red-600 text-sm p-3 rounded-xl">
              {teacherLoginError}
            </div>
          )}

          <button
            type="submit"
            className="w-full bg-indigo-600 hover:bg-indigo-700 text-white font-semibold py-3 rounded-xl transition"
          >
            Đăng nhập
          </button>

          <button
            type="button"
            onClick={() => {
              setMode('student');
              setTeacherLoginError('');
            }}
            className="w-full text-slate-500 hover:text-slate-800 text-sm"
          >
            ← Quay lại Học sinh
          </button>

        </form>
      </div>
    </div>
  );
}
function TeacherDashboard({
  db,
  appId,
  sets,
  selectedSetId,
  setSelectedSetId,
  results,
  vocabTests,
  vocabTestResults,
  isCreatingSet,
  setIsCreatingSet,
  setTitle,
  setSetTitle,
  setDescription,
  setSetDescription,
  setGroups,
  setSetGroups,
  groupOptions,
  handleAddGroupName,
  handleDeleteGroup,
  terms,
  setTerms,
  handleAddTermRow,
  handleTermChange,
  handleRemoveTermRow,
  handleTermImageUpload,
  handleSaveSet,
  handleStartEditSet,
  handleDeleteSet,
    handleVocabularyImport,
  isImportingVocabulary,
  setIsImportingVocabulary,
  importedTerms,
  setImportedTerms,
    vocabImportError,
    setVocabImportError,
  copyShareLink,
  copiedLink,
    testEnabled,
  setTestEnabled,

  // Student roster
  roster,
  rosterName,
  setRosterName,
  rosterCode,
  setRosterCode,
  rosterClass,
  setRosterClass,
  rosterStages,
setRosterStages,
  editingRosterCode,
  setEditingRosterCode,
  handleSaveRosterStudent,
  handleEditRosterStudent,
  handleDeleteRosterStudent,
  importedStudents,
  setImportedStudents,
  isImporting,
  handleRosterFileChange,
  handleImportRosterStudents
}) {
  const [showQRCode, setShowQRCode] = useState(false);
  const [isCreatingTest, setIsCreatingTest] = useState(false);
  const [testPanelTab, setTestPanelTab] = useState('list');
  const [testSearch, setTestSearch] = useState('');
  const [testStageFilter, setTestStageFilter] = useState('all');
  const [testStatusFilter, setTestStatusFilter] = useState('all');
  const [testPage, setTestPage] = useState(1);
  const TESTS_PER_PAGE = 8;
  const [showAllTestResults, setShowAllTestResults] = useState(false);
  const [analyticsTestFilter, setAnalyticsTestFilter] = useState('');
  const [analyticsClassFilter, setAnalyticsClassFilter] = useState('');
  const [analyticsFrom, setAnalyticsFrom] = useState('');
  const [analyticsTo, setAnalyticsTo] = useState('');
  const [testTitle, setTestTitle] = useState('');
  const [testReminder, setTestReminder] = useState('');
  const [testDueDate, setTestDueDate] = useState('');
  const [testQuestions, setTestQuestions] = useState([]);
  const [testExcelError, setTestExcelError] = useState('');
  const [testExcelFileName, setTestExcelFileName] = useState('');
  const [editingTestId, setEditingTestId] = useState('');
  const [editingQuestionIndex, setEditingQuestionIndex] = useState(-1);
  const [activeTab, setActiveTab] = useState('overview');
  const [rosterSearch, setRosterSearch] = useState('');
  const [rosterGroupFilter, setRosterGroupFilter] = useState('');
  const [showGroupManager, setShowGroupManager] = useState(false);
  const [newGroupName, setNewGroupName] = useState('');
  const [groupBusy, setGroupBusy] = useState(false);
  const [groupFeedback, setGroupFeedback] = useState({ error: false, text: '' });
  const groupMutationLock = useRef(false);
  const groupInputRef = useRef(null);
  const addRosterGroup = async () => {
    if (groupMutationLock.current || !newGroupName.trim()) return;
    groupMutationLock.current = true;
    setGroupBusy(true);
    setGroupFeedback({ error: false, text: '' });
    try {
      const name = await handleAddGroupName(newGroupName);
      setRosterStages(prev => prev.includes(name) ? prev : [...prev, name]);
      setNewGroupName('');
      setGroupFeedback({ error: false, text: `Đã thêm và chọn nhóm “${name}”.` });
      groupInputRef.current?.focus();
    } catch (error) {
      setGroupFeedback({ error: true, text: error?.message || 'Không thể thêm nhóm. Vui lòng thử lại.' });
    } finally { groupMutationLock.current = false; setGroupBusy(false); }
  };
  const removeRosterGroup = async (group) => {
    if (groupMutationLock.current || !window.confirm(`Xóa nhóm “${group}” khỏi danh sách? Chỉ có thể xóa nhóm chưa được sử dụng.`)) return;
    groupMutationLock.current = true;
    setGroupBusy(true);
    setGroupFeedback({ error: false, text: '' });
    try {
      await handleDeleteGroup(group);
      if (rosterGroupFilter === group) setRosterGroupFilter('');
      if (selectedGroup === group) setSelectedGroup('');
      setGroupFeedback({ error: false, text: `Đã xóa nhóm “${group}”.` });
    } catch (error) {
      setGroupFeedback({ error: true, text: error?.message || 'Không thể xóa nhóm. Vui lòng thử lại.' });
    } finally { groupMutationLock.current = false; setGroupBusy(false); }
  };

  const [selectedGroup, setSelectedGroup] = useState('');
  const classCount = new Set(roster.map((r: any) => String(r.className || '').trim()).filter(Boolean)).size;
  const filteredRoster = roster.filter((r: any) => {
    const q = rosterSearch.trim().toLocaleLowerCase('vi');
    return (!q || [r.id,r.name,r.className,...(r.stages||[])].some(x => String(x||'').toLocaleLowerCase('vi').includes(q))) && (!rosterGroupFilter || (r.stages||[]).includes(rosterGroupFilter));
  });
  const [setSearch, setSetSearch] = useState('');
  const [setSort, setSetSort] = useState('recent');
  const [setView, setSetView] = useState('grid');
  const [setPage, setSetPage] = useState(1);
  const SETS_PER_PAGE = 12;
  const filteredSets = sets
    .filter((set) => !selectedGroup || (set.groups || []).includes(selectedGroup))
    .filter((set) => {
      const q = setSearch.trim().toLocaleLowerCase('vi');
      if (!q) return true;
      const termsText = (set.terms || []).map((term) => `${term.term || ''} ${term.meaning || ''} ${term.definition || ''}`).join(' ');
      return `${set.title || ''} ${set.description || ''} ${(set.groups || []).join(' ')} ${termsText}`.toLocaleLowerCase('vi').includes(q);
    })
    .sort((a, b) => {
      if (setSort === 'az') return String(a.title || '').localeCompare(String(b.title || ''), 'vi');
      if (setSort === 'words') return (b.terms?.length || 0) - (a.terms?.length || 0);
      return (new Date(b.updatedAt || b.createdAt || 0).getTime() - new Date(a.updatedAt || a.createdAt || 0).getTime()) || String(b.id).localeCompare(String(a.id));
    });
  const totalSetPages = Math.max(1, Math.ceil(filteredSets.length / SETS_PER_PAGE));
  const paginatedSets = filteredSets.slice((setPage - 1) * SETS_PER_PAGE, setPage * SETS_PER_PAGE);
  useEffect(() => { if (setPage > totalSetPages) setSetPage(totalSetPages); }, [setPage, totalSetPages]);
    // Bộ lọc kết quả học sinh
const [selectedStudent, setSelectedStudent] = useState('');
const [dateFrom, setDateFrom] = useState('');
const [dateTo, setDateTo] = useState('');
const [selectedResultIds, setSelectedResultIds] = useState<string[]>([]);
  
const selectedSet = sets.find(s => s.id === selectedSetId);

const filteredAnalyticsResults = vocabTestResults.filter((r) => {
  const resultDate = String(r.date || r.createdAt || '').slice(0, 10);
  return (!analyticsTestFilter || (r.testId === analyticsTestFilter || r.testTitle === analyticsTestFilter))
    && (!analyticsClassFilter || String(r.studentClass || '') === analyticsClassFilter)
    && (!analyticsFrom || resultDate >= analyticsFrom)
    && (!analyticsTo || resultDate <= analyticsTo);
});
const analyticsStudentRows = Object.values(filteredAnalyticsResults.reduce((acc, r) => {
  const key = String(r.studentCode || r.studentName || 'unknown');
  if (!acc[key]) acc[key] = { key, name: r.studentName || '—', code: r.studentCode || '—', studentClass: r.studentClass || 'Chưa phân lớp', attempts: 0, totalPercent: 0, latestDate: '' };
  acc[key].attempts += 1;
  acc[key].totalPercent += Number(r.percentage ?? (Number(r.total) ? Number(r.score || 0) / Number(r.total) * 100 : 0));
  const d = String(r.date || r.createdAt || '').slice(0, 10);
  if (d > acc[key].latestDate) acc[key].latestDate = d;
  return acc;
}, {})).map((s) => ({ ...s, average: Math.round(s.totalPercent / s.attempts) })).sort((a,b) => a.average - b.average);
const analyticsAverage = filteredAnalyticsResults.length ? Math.round(filteredAnalyticsResults.reduce((sum, r) => sum + Number(r.percentage ?? (Number(r.total) ? Number(r.score || 0) / Number(r.total) * 100 : 0)), 0) / filteredAnalyticsResults.length) : 0;
const analyticsPassCount = filteredAnalyticsResults.filter(r => Number(r.percentage ?? (Number(r.total) ? Number(r.score || 0) / Number(r.total) * 100 : 0)) >= 70).length;
const analyticsClasses = [...new Set(vocabTestResults.map(r => String(r.studentClass || '').trim()).filter(Boolean))].sort();

const filteredVocabTests = vocabTests.filter((test) => {
  const title = String(test.title || test.testTitle || '').toLowerCase();
  const set = sets.find((item) => item.id === test.setId);
  // Sync the test filter with the same dynamic group list used by Vocabulary Packs.
  // Prefer the linked pack's groups; fall back to legacy stage fields for older records.
  const linkedGroups = Array.isArray(set?.groups) && set.groups.length
    ? set.groups
    : [test.stage || set?.stage].filter(Boolean);
  const search = testSearch.trim().toLowerCase();
  const published = test.enabled !== false;
  return (!search || title.includes(search) || String(set?.title || test.setTitle || '').toLowerCase().includes(search))
    && (testStageFilter === 'all' || linkedGroups.some((group) => String(group).toLowerCase() === testStageFilter.toLowerCase()))
    && (testStatusFilter === 'all' || (testStatusFilter === 'published' ? published : !published));
});
const totalTestPages = Math.max(1, Math.ceil(filteredVocabTests.length / TESTS_PER_PAGE));
const pagedVocabTests = filteredVocabTests.slice((Math.min(testPage, totalTestPages) - 1) * TESTS_PER_PAGE, Math.min(testPage, totalTestPages) * TESTS_PER_PAGE);
const [selectedTestSetId, setSelectedTestSetId] = useState('');
const [testQuestionType, setTestQuestionType] = useState('mcq');
const [testQuestionPrompt, setTestQuestionPrompt] = useState('');
const [testQuestionOptions, setTestQuestionOptions] = useState(['', '', '', '']);
const [testQuestionAnswer, setTestQuestionAnswer] = useState('');
const [testSaving, setTestSaving] = useState(false);
const testSaveLock = useRef(false);

const handleTestExcelImport = async (event) => {
  const file = event.target.files?.[0];
  if (!file) return;
  setTestExcelError('');
  setTestExcelFileName('');
  try {
    const buffer = await file.arrayBuffer();
    const XLSX = await import('xlsx');
    const workbook = XLSX.read(buffer, { type: 'array' });
    const sheet = workbook.Sheets[workbook.SheetNames[0]];
    const rows = XLSX.utils.sheet_to_json(sheet, { defval: '', raw: false });
    if (!rows.length) {
      setTestExcelError('File Excel chưa có dữ liệu câu hỏi.');
      return;
    }
    const normalize = (value) => String(value ?? '').trim().toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]/g, '');
    const parsed = rows.map((row, index) => {
      const data = {};
      Object.entries(row).forEach(([key, value]) => { data[normalize(key)] = String(value ?? '').trim(); });
      const get = (...keys) => {
        for (const key of keys) if (data[normalize(key)]) return data[normalize(key)];
        return '';
      };
      const prompt = get('question', 'prompt', 'cau hoi', 'noi dung cau hoi', 'sentence');
      const answer = get('answer', 'correct answer', 'dap an', 'dap an dung');
      const rawType = normalize(get('type', 'question type', 'loai cau hoi'));
      const type = (!rawType || ['mcq', 'multiplechoice', 'tracnghiem', 'multiple'].includes(rawType)) ? 'mcq' : (['fill', 'fillintheblank', 'blank', 'dien tu', 'dien tu vao cho trong'].includes(rawType) ? 'fill' : rawType);
      const options = [
        get('option1', 'option 1', 'a', 'choice a', 'lua chon 1'),
        get('option2', 'option 2', 'b', 'choice b', 'lua chon 2'),
        get('option3', 'option 3', 'c', 'choice c', 'lua chon 3'),
        get('option4', 'option 4', 'd', 'choice d', 'lua chon 4')
      ];
      return { rowNumber: index + 2, prompt, answer, type, options };
    });
    const errors = [];
    const questions = [];
    parsed.forEach((q) => {
      if (!q.prompt && !q.answer && q.options.every(x => !x)) return;
      if (!q.prompt || !q.answer) { errors.push(`Dòng ${q.rowNumber}: thiếu câu hỏi hoặc đáp án.`); return; }
      if (q.type !== 'mcq' && q.type !== 'fill') { errors.push(`Dòng ${q.rowNumber}: loại câu hỏi phải là MCQ hoặc Fill.`); return; }
      if (q.type === 'mcq' && (q.options.some(x => !x) || !q.options.some(x => x.toLowerCase() === q.answer.toLowerCase()))) {
        errors.push(`Dòng ${q.rowNumber}: MCQ cần đủ 4 lựa chọn và đáp án phải trùng một lựa chọn.`); return;
      }
      questions.push({ type: q.type, prompt: q.prompt, answer: q.answer, options: q.type === 'mcq' ? q.options : [] });
    });
    if (!questions.length) {
      setTestExcelError(errors.length ? errors.join('\n') : 'Không tìm thấy câu hỏi hợp lệ. Kiểm tra tên cột trong file mẫu.');
      return;
    }
    if (errors.length) {
      setTestExcelError(`Đã nhập trước ${questions.length} câu hợp lệ. Một số dòng bị bỏ qua:\n${errors.join('\n')}`);
    }
    setTestQuestions(questions);
    setEditingQuestionIndex(-1);
    setTestExcelFileName(file.name);
  } catch (error) {
    console.error('Import test Excel error:', error);
    setTestExcelError('Không đọc được file. Vui lòng dùng định dạng .xlsx, .xls hoặc .csv.');
  } finally {
    event.target.value = '';
  }
};

const handleAddTestQuestion = () => {
  const prompt = testQuestionPrompt.trim();
  const answer = testQuestionAnswer.trim();

  if (!prompt || !answer) {
    alert('Vui lòng nhập câu hỏi và đáp án đúng.');
    return;
  }

  if (
    testQuestionType === 'mcq' &&
    (
      testQuestionOptions.some(option => !option.trim()) ||
      !testQuestionOptions.some(option => option.trim() === answer)
    )
  ) {
    alert('Vui lòng nhập đủ 4 lựa chọn và đảm bảo đáp án đúng trùng một lựa chọn.');
    return;
  }

  const questionData = {
    ...(editingQuestionIndex >= 0 ? testQuestions[editingQuestionIndex] : {}),
    type: testQuestionType,
    prompt,
    options: testQuestionType === 'mcq' ? testQuestionOptions.map(option => option.trim()) : [],
    answer
  };

  if (editingQuestionIndex >= 0) {
    setTestQuestions(previous => previous.map((item, index) => index === editingQuestionIndex ? questionData : item));
    setEditingQuestionIndex(-1);
  } else {
    setTestQuestions(previous => [...previous, questionData]);
  }
  setTestQuestionPrompt('');
  setTestQuestionOptions(['', '', '', '']);
  setTestQuestionAnswer('');
};

const handleEditTestQuestion = (index) => {
  const question = testQuestions[index];
  if (!question) return;
  setTestQuestionType(question.type || 'mcq');
  setTestQuestionPrompt(question.prompt || '');
  setTestQuestionOptions(question.options?.length ? [...question.options] : ['', '', '', '']);
  setTestQuestionAnswer(question.answer || '');
  setEditingQuestionIndex(index);
};

const handleEditTest = (test) => {
  setEditingTestId(test.id);
  setTestTitle(test.title || '');
  setTestReminder(test.reminder || '');
  setTestDueDate(test.dueDate || '');
  setSelectedTestSetId(test.setId || '');
  setTestQuestions(Array.isArray(test.questions) ? test.questions.map(q => ({...q})) : []);
  setTestQuestionType('mcq');
  setTestQuestionPrompt('');
  setTestQuestionOptions(['', '', '', '']);
  setTestQuestionAnswer('');
  setEditingQuestionIndex(-1);
  setIsCreatingTest(true);
  setTestPanelTab('form');
};

const handleSaveTest = async () => {
  if (testSaveLock.current) return;
  if (editingQuestionIndex >= 0) { alert("Hãy lưu hoặc hủy câu hỏi đang sửa trước."); return; }
  const linkedSet = sets.find(set => set.id === selectedTestSetId);

  if (!testTitle.trim()) {
    alert('Vui lòng nhập tên bài kiểm tra.');
    return;
  }

  if (!linkedSet || linkedSet.testEnabled === false) {
    alert('Vui lòng chọn bộ từ vựng đã bật Test.');
    return;
  }

  if (testQuestions.length === 0) {
    alert('Vui lòng thêm ít nhất một câu hỏi.');
    return;
  }

  testSaveLock.current = true;
  setTestSaving(true);

  try {
    const wasEditingTest = Boolean(editingTestId);
    const testPayload = {
      title: testTitle.trim(),
      reminder: testReminder.trim(),
      dueDate: testDueDate || '',
      setId: linkedSet.id,
      setTitle: linkedSet.title,
      questions: testQuestions,
      enabled: editingTestId ? (vocabTests.find(test => test.id === editingTestId)?.enabled !== false) : true,
      updatedAt: new Date().toISOString()
    };
    if (editingTestId) {
      await updateDoc(doc(db, 'artifacts', appId, 'public', 'data', 'vocab_tests', editingTestId), testPayload);
    } else {
      await addDoc(collection(db, 'artifacts', appId, 'public', 'data', 'vocab_tests'), {
        ...testPayload,
        createdAt: new Date().toISOString()
      });
    }

    setEditingTestId('');
    setTestTitle('');
    setTestReminder('');
    setTestDueDate('');
    setTestQuestions([]);
    setSelectedTestSetId('');
    setIsCreatingTest(false);
    setTestPanelTab('list');
    alert(wasEditingTest ? 'Đã cập nhật bài kiểm tra!' : 'Đã lưu bài kiểm tra!');
  } catch (error) {
    console.error('Error saving test:', error);
    alert('Không lưu được bài kiểm tra. Hãy kiểm tra quyền Firestore.');
  } finally {
    testSaveLock.current = false;
    setTestSaving(false);
  }
};

const renderTestSaveActions = (position: 'top' | 'bottom') => (
    <div className={`flex flex-wrap gap-3 ${position === 'top' ? 'border-b border-slate-100 pb-4' : 'border-t border-slate-100 pt-4'}`}>
      <button
        type="button"
        onClick={handleSaveTest}
        disabled={testSaving || editingQuestionIndex >= 0}
        className="rounded-xl bg-indigo-600 px-5 py-3 font-semibold text-white disabled:opacity-50"
      >
        {testSaving ? 'Đang lưu...' : 'Lưu bài kiểm tra'}
      </button>

      <button
        type="button"
        onClick={() => setIsCreatingTest(false)}
        disabled={testSaving}
        className="rounded-xl border border-slate-300 px-5 py-3 font-semibold text-slate-700 disabled:opacity-50"
      >
        Hủy
      </button>
    </div>
);

const handleDeleteTest = async (test) => {
  const confirmed = window.confirm(
    `Bạn có chắc muốn xóa đề "${test.title}" không?\n\nLịch sử điểm của học sinh sẽ được giữ lại.`
  );

  if (!confirmed) return;

  try {
    await deleteDoc(
      doc(
        db,
        'artifacts',
        appId,
        'public',
        'data',
        'vocab_tests',
        test.id
      )
    );

    alert('Đã xóa bài kiểm tra thành công!');
  } catch (error) {
    console.error('Error deleting test:', error);
    alert('Không thể xóa bài kiểm tra. Hãy kiểm tra Firestore Rules.');
  }
};

// Lọc kết quả học sinh
const filteredResults = results.filter((r) => {
  const matchesSet = !selectedSetId || r.setId === selectedSetId;
  const matchesStudent =
    !selectedStudent || r.studentCode === selectedStudent;
  const matchesDateFrom = !dateFrom || r.date >= dateFrom;
  const matchesDateTo = !dateTo || r.date <= dateTo;

  return (
    matchesSet &&
    matchesStudent &&
    matchesDateFrom &&
    matchesDateTo
  );
});

// Xóa các kết quả đã chọn
const handleDeleteSelectedResults = async () => {
  if (selectedResultIds.length === 0) {
    alert('Vui lòng chọn ít nhất một kết quả!');
    return;
  }

  const confirmed = window.confirm(
    `Bạn có chắc muốn xóa ${selectedResultIds.length} kết quả đã chọn không?`
  );

  if (!confirmed) return;

  try {
    await Promise.all(
      selectedResultIds.map((resultId) =>
        deleteDoc(
          doc(
            db,
            'artifacts',
            appId,
            'public',
            'data',
            'vocab_results',
            resultId
          )
        )
      )
    );

    setSelectedResultIds([]);
    alert('Đã xóa các kết quả đã chọn!');
  } catch (error) {
    console.error('Error deleting results:', error);
    alert('Không thể xóa kết quả. Hãy kiểm tra Firestore Rules.');
  }
};
  return (
    <div className="teacher-pro space-y-6">
      {isCreatingSet ? (
        /* CREATE / EDIT SET FORM */
        <div className="bg-white p-6 rounded-2xl shadow-sm border border-slate-200 animate-fadeIn">
          <div className="flex justify-between items-center mb-6">
            <h3 className="text-lg font-bold text-slate-800">
              {setTitle ? `Chỉnh Sửa: ${setTitle}` : 'Tạo Bộ Từ Vựng Mới'}
            </h3>
            <button
              onClick={() => setIsCreatingSet(false)}
              className="text-slate-400 hover:text-slate-600 font-medium text-sm"
            >
              Hủy Bỏ
            </button>
          </div>

          <form onSubmit={handleSaveSet} className="space-y-6">

{/* TOP ACTION BAR */}
<div className="flex justify-end gap-3 pb-5 mb-5 border-b border-slate-100">
  <button
    type="button"
    onClick={() => setIsCreatingSet(false)}
    className="px-5 py-2.5 rounded-xl border border-slate-300 text-slate-600 hover:bg-slate-100 font-medium text-sm transition"
  >
    Hủy
  </button>

  <button
    type="submit"
    className="px-6 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-medium text-sm shadow-md transition"
  >
    Lưu Bộ Từ Vựng
  </button>
</div>

  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="block text-sm font-semibold text-slate-700 mb-1">
                  Tên Bộ Từ Vựng <span className="text-red-500">*</span>
                </label>
                <input
                  type="text"
                  required
                  placeholder="Ví dụ: Unit 1 - Family & Friends"
                  value={setTitle}
                  onChange={(e) => setSetTitle(e.target.value)}
                  className="w-full px-4 py-2.5 rounded-xl border border-slate-300 focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 text-sm outline-none transition"
                />
              </div>
              <div>
                <label className="block text-sm font-semibold text-slate-700 mb-1">
                  Mô Tả / Ghi Chú
                </label>
                <input
                  type="text"
                  placeholder="Ví dụ: Từ vựng Tiếng Anh lớp 6 nâng cao"
                  value={setDescription}
                  onChange={(e) => setSetDescription(e.target.value)}
                  className="w-full px-4 py-2.5 rounded-xl border border-slate-300 focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 text-sm outline-none transition"
                />
              </div>
            </div>

<div className="flex items-center justify-between gap-4 rounded-xl border border-emerald-200 bg-emerald-50 p-4">
  <div>
    <p className="font-semibold text-slate-800">
      Bật bài kiểm tra (Test)
    </p>
    <p className="mt-1 text-sm text-slate-600">
      Cho phép học sinh làm bài kiểm tra riêng cho bộ từ vựng này.
    </p>
  </div>

  <label className="flex items-center gap-2 shrink-0 cursor-pointer">
    <input
      type="checkbox"
      checked={testEnabled}
      onChange={(e) => setTestEnabled(e.target.checked)}
      className="h-5 w-5 accent-emerald-600"
    />
    <span className="text-sm font-medium text-slate-700">
      Bật Test
    </span>
  </label>
</div>

{/* Vocabulary Groups */}
<div className="bg-indigo-50/60 border border-indigo-100 rounded-2xl p-5">
  <div className="mb-4">
    <h4 className="font-bold text-slate-800 text-sm">
      Lớp / Nhóm
    </h4>

    <p className="text-xs text-slate-500 mt-1">
      Chọn một hoặc nhiều lớp / nhóm được phép sử dụng bộ từ này.
    </p>
  </div>
  <p className="mb-3 text-xs text-indigo-700">Thêm hoặc quản lý nhóm tại Học sinh &amp; lớp → Thêm học sinh mới.</p>
  {groupOptions.length === 0 && <p className="mb-3 rounded-lg bg-amber-50 p-3 text-xs text-amber-800">Chưa có nhóm nào. Hãy tạo nhóm trong Học sinh &amp; lớp trước.</p>}
  <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-5 gap-3">
    {groupOptions.map((group) => {
  const isSelected = setGroups.includes(group);

  return (
    <div
      key={group}
      className={`flex items-center gap-2 px-3 py-3 rounded-xl border-2 transition ${
        isSelected
          ? 'bg-indigo-600 border-indigo-600 text-white'
          : 'bg-white border-slate-200 text-slate-700 hover:border-indigo-300'
      }`}
    >
      {/* Checkbox / chọn nhóm */}
      <label className="flex items-center gap-2 flex-1 min-w-0 cursor-pointer">
        <input
          type="checkbox"
          checked={isSelected}
          onChange={() => {
            if (isSelected) {
              setSetGroups(
                setGroups.filter((item) => item !== group)
              );
            } else {
              setSetGroups([
                ...setGroups,
                group
              ]);
            }
          }}
          className="sr-only"
        />

        <span
          className={`w-5 h-5 shrink-0 rounded-md border flex items-center justify-center text-xs font-black ${
            isSelected
              ? 'bg-white text-indigo-600 border-white'
              : 'bg-white border-slate-300'
          }`}
        >
          {isSelected ? '✓' : ''}
        </span>

        <span className="text-sm font-bold truncate">
          {group}
        </span>
      </label>

    </div>
  );
})}
  </div>

  {setGroups.length > 0 ? (
    <p className="mt-4 text-xs font-semibold text-indigo-600">
      Đã chọn: {setGroups.join(' · ')}
    </p>
  ) : (
    <p className="mt-4 text-xs text-slate-400">
      Chưa chọn lớp / nhóm
    </p>
  )}
</div>
            {/* Terms List Input */}
            <div className="space-y-4">
              
              <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
  <div>
    <h4 className="font-semibold text-slate-800 text-sm uppercase tracking-wider">
      Danh Sách Từ ({terms.length})
    </h4>

    <p className="text-xs text-slate-400 mt-1">
      Từ · Nghĩa TV · Ví dụ
    </p>
  </div>

  <label className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-emerald-50 text-emerald-700 border border-emerald-200 hover:bg-emerald-100 font-bold text-sm cursor-pointer transition">
    <Upload className="w-4 h-4" />
    Nhập từ Excel

    <input
      type="file"
      accept=".xlsx,.xls,.csv"
      onChange={handleVocabularyImport}
      className="hidden"
    />
  </label>
</div>
{vocabImportError && (
  <div className="p-4 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-sm font-semibold">
    ⚠️ {vocabImportError}
  </div>
)}

{isImportingVocabulary && (
  <div className="rounded-2xl border-2 border-emerald-100 bg-emerald-50/40 p-5 space-y-4">
    <div className="flex items-start justify-between gap-3">
      <div>
        <h5 className="font-black text-slate-800">
          Xem trước dữ liệu nhập
        </h5>
        <p className="text-xs text-slate-500 mt-1">
          Đã đọc {importedTerms.length} từ. Kiểm tra trước khi thêm vào bộ từ.
        </p>
      </div>

      <button
        type="button"
        onClick={() => {
          setIsImportingVocabulary(false);
          setImportedTerms([]);
        }}
        className="text-sm font-bold text-slate-400 hover:text-rose-500"
      >
        Hủy
      </button>
    </div>

    <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white">
      <table className="w-full text-sm">
        <thead>
          <tr className="bg-slate-50 text-left">
            <th className="px-3 py-2 font-bold text-slate-600">Từ</th>
            <th className="px-3 py-2 font-bold text-slate-600">Nghĩa TV</th>
            <th className="px-3 py-2 font-bold text-slate-600">Ví dụ</th>
          </tr>
        </thead>

        <tbody>
          {importedTerms.slice(0, 10).map((item) => (
            <tr key={item.id} className="border-t border-slate-100">
              <td className="px-3 py-2 font-bold text-slate-800">
                {item.term}
              </td>
              <td className="px-3 py-2 text-slate-600">
                {item.meaning || '—'}
  
              </td>
              <td className="px-3 py-2 text-slate-500">
                {item.example || '—'}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>

    {importedTerms.length > 10 && (
      <p className="text-xs text-slate-500">
        Hiển thị 10 từ đầu tiên. Tổng cộng: {importedTerms.length} từ.
      </p>
    )}

    <button
      type="button"
      onClick={() => {
        setTerms((prev) => [...prev, ...importedTerms]);
        setIsImportingVocabulary(false);
        setImportedTerms([]);
      }}
      className="w-full py-3 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-black shadow-md transition"
    >
      ✓ Thêm {importedTerms.length} từ vào bộ từ
    </button>
  </div>
)}
              {terms.map((item, index) => (
                <div key={item.id || index} className="p-4 bg-slate-50 rounded-xl border border-slate-200 flex flex-col md:flex-row gap-3 items-start md:items-center relative group">
                  <span className="font-extrabold text-slate-400 text-xs w-6">#{index + 1}</span>
                  <div className="flex-1 w-full grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-3">
  <input
    type="text"
    placeholder="Từ / Khái niệm (English)"
    value={item.term}
    onChange={(e) => handleTermChange(item.id, 'term', e.target.value)}
    className="px-3.5 py-2.5 rounded-lg border border-slate-300 text-sm focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 outline-none"
  />

  <input
    type="text"
    placeholder="Nghĩa tiếng Việt"
    value={item.meaning || ''}
    onChange={(e) => handleTermChange(item.id, 'meaning', e.target.value)}
    className="px-3.5 py-2.5 rounded-lg border border-slate-300 text-sm focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 outline-none"
  />

  <input
    type="text"
    placeholder="Ví dụ"
    value={item.example || ''}
    onChange={(e) => handleTermChange(item.id, 'example', e.target.value)}
    className="px-3.5 py-2.5 rounded-lg border border-slate-300 text-sm focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 outline-none"
  />
  <div className="md:col-span-2 lg:col-span-3 flex flex-col gap-3">
  <div className="flex items-center gap-3">
    <label className="cursor-pointer px-4 py-2.5 rounded-lg border border-indigo-200 bg-indigo-50 text-indigo-600 font-bold text-sm hover:bg-indigo-100 transition">
      📷 Tải ảnh lên
      <input
        type="file"
        accept="image/*"
        className="hidden"
        onChange={(e) => {
          const file = e.target.files?.[0];
          if (file) {
            handleTermImageUpload(item.id, file);
          }
        }}
      />
    </label>

    <span className="text-xs text-slate-400">
      hoặc dán link ảnh bên dưới
    </span>
  </div>

  <input
    type="url"
    placeholder="https://example.com/image.jpg"
    value={item.imageUrl || ''}
    onChange={(e) =>
      handleTermChange(item.id, 'imageUrl', e.target.value)
    }
    className="px-3.5 py-2.5 rounded-lg border border-slate-300 text-sm focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 outline-none"
  />

  {item.imageUrl && (
    <img
      src={item.imageUrl}
      alt={item.term || 'Vocabulary image'}
      className="w-24 h-24 object-cover rounded-xl border border-slate-200"
    />
  )}
</div>
</div>
                  <button
                    type="button"
                    onClick={() => handleRemoveTermRow(item.id)}
                    className="p-2 text-slate-400 hover:text-red-500 rounded-lg hover:bg-red-50 transition"
                    title="Xóa hàng"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              ))}

              <button
                type="button"
                onClick={handleAddTermRow}
                className="w-full py-3 border-2 border-dashed border-indigo-200 hover:border-indigo-400 text-indigo-600 font-medium rounded-xl hover:bg-indigo-50/50 transition flex items-center justify-center gap-2 text-sm"
              >
                <Plus className="w-4 h-4" /> Thêm Từ Mới
              </button>
            </div>

                        <div className="flex justify-end gap-3 pt-4 border-t border-slate-100">
              <button
                type="button"
                onClick={() => setIsCreatingSet(false)}
                className="px-5 py-2.5 rounded-xl border border-slate-300 text-slate-600 hover:bg-slate-100 font-medium text-sm transition"
              >
                Hủy
              </button>

              <button
                type="submit"
                className="px-6 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-medium text-sm shadow-md transition"
              >
                Lưu Bộ Từ Vựng
              </button>
            </div>

          </form>
        </div>
        ) : (
          
        /* MAIN TEACHER VIEW: SETS & RESULTS */
        <div className="space-y-6">
          <div className="tp-layout">
            <nav className="tp-nav" aria-label="Không gian giáo viên">
              <div className="tp-brand"><span>✦</span> Teacher Studio <small>PRO WORKSPACE</small></div>
              {[
                {label:'Không gian làm việc',items:[['overview','🏠','Tổng quan'],['sets','📚','Từ vựng'],['grammar','🧠','Ngữ pháp'],['tests','📝','Bài kiểm tra']]},
                {label:'Quản lý & theo dõi',items:[['roster','👥','Học sinh & lớp'],['leaderboard','🏆','Kết quả học tập'],['analytics','📊','Phân tích & báo cáo'],['rewards-control','🎁','Quản lý phần thưởng']]}
              ].map(group=><div className="tp-nav-group" key={group.label}><p>{group.label}</p>{group.items.map(([id,emoji,label])=><button type="button" key={id} aria-current={activeTab===id?'page':undefined} onClick={()=>setActiveTab(id)} className={activeTab===id?'tp-active':''}><span aria-hidden="true">{emoji}</span><span>{label}</span></button>)}</div>)}
            </nav>
            <div className="tp-content" key="teacher-content">
{activeTab === 'overview' ? (
  <section className="teacher-studio space-y-6">
    <div className="tp-hero rounded-3xl bg-gradient-to-r from-indigo-700 via-violet-700 to-fuchsia-600 p-6 sm:p-8 text-white shadow-lg">
      <p className="text-xs font-bold tracking-[.2em] text-indigo-100">VOCABMASTER · TEACHER STUDIO</p>
      <h2 className="mt-2 text-2xl sm:text-3xl font-black">Chào mừng trở lại! 👋</h2>
      <p className="mt-2 text-sm text-indigo-100">Quản lý bài học, học sinh và kết quả tại một nơi.</p>
    </div>
    <div className="tp-metrics grid grid-cols-2 gap-3 lg:grid-cols-4">
      {[
        ['👩‍🎓','Học sinh',roster.length],['🏫','Lớp',classCount],['📚','Vocabulary Packs',sets.length],['📝','Bài kiểm tra',vocabTests.length]
      ].map(([emoji,label,value])=><div key={String(label)} className="rounded-2xl border border-slate-200 bg-white p-4 sm:p-5 shadow-sm"><div className="text-2xl">{emoji}</div><p className="mt-2 text-xs font-bold text-slate-500">{label}</p><p className="mt-1 text-3xl font-black text-slate-800">{value}</p></div>)}
    </div>
    <div className="rounded-3xl border border-slate-200 bg-white p-5 sm:p-6 shadow-sm">
      <h3 className="text-xl font-black text-slate-800">⚡ Thao tác nhanh</h3>
      <p className="mt-1 text-sm text-slate-500">Chọn công việc bạn muốn thực hiện.</p>
      <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {[
          ['📚','Thư viện Vocabulary','sets'],['🧠','Quản lý Grammar','grammar'],['👥','Quản lý học sinh','roster'],['📊','Kết quả học tập','leaderboard'],['📈','Learning Analytics','analytics'],['📝','Bài kiểm tra','tests']
        ].map(([emoji,label,tab])=><button type="button" key={tab} onClick={()=>setActiveTab(tab)} className="flex items-center gap-3 rounded-2xl border border-slate-200 bg-slate-50 p-4 text-left font-bold text-slate-700 transition hover:border-indigo-300 hover:bg-indigo-50"><span className="text-2xl">{emoji}</span><span>{label}</span><span className="ml-auto text-indigo-500">→</span></button>)}
      </div>
    </div>
    <div className="grid gap-4 lg:grid-cols-2">
      <div className="rounded-3xl border border-slate-200 bg-white p-5 shadow-sm"><h3 className="font-black text-slate-800">📚 Bộ từ gần đây</h3><div className="mt-3 space-y-2">{sets.slice(0,5).map((item:any)=><button key={item.id} type="button" onClick={()=>{setActiveTab('sets');handleStartEditSet(item);}} className="flex w-full items-center justify-between rounded-xl bg-slate-50 px-3 py-3 text-left text-sm hover:bg-indigo-50"><span className="font-semibold text-slate-700">{item.title}</span><span className="shrink-0 text-slate-400">{item.terms?.length||0} từ</span></button>)}{sets.length===0&&<p className="text-sm text-slate-500">Chưa có bộ từ nào.</p>}</div></div>
      <div className="rounded-3xl border border-slate-200 bg-white p-5 shadow-sm"><h3 className="font-black text-slate-800">🏫 Lớp học</h3><div className="mt-3 flex flex-wrap gap-2">{Array.from(new Set(roster.map((r:any)=>String(r.className||'').trim()).filter(Boolean))).map((name:any)=><button key={name} type="button" onClick={()=>{setRosterSearch(name);setActiveTab('roster');}} className="rounded-xl bg-indigo-50 px-3 py-2 text-sm font-bold text-indigo-700 hover:bg-indigo-100">{name}</button>)}{classCount===0&&<p className="text-sm text-slate-500">Chưa có lớp nào.</p>}</div></div>
    </div>
  </section>
) : activeTab === 'rewards-control' ? (
  <TeacherRewards db={db} appId={appId} roster={roster}/>
) : activeTab === 'analytics' ? (
  <TeacherInsights db={db} appId={appId} roster={roster} vocabResults={results} testResults={vocabTestResults} sets={sets} />
) : activeTab === 'grammar' ? (
  <GrammarPractice db={db} appId={appId} teacher={true} groupOptions={groupOptions} />
) : activeTab === 'tests' ? (
  <div className="space-y-5">
    <div className="flex items-center justify-between gap-3">
      <div>
        <h2 className="text-xl font-bold text-slate-800">
          Quản lý bài kiểm tra
        </h2>
        <p className="text-sm text-slate-500 mt-1">
          Tạo và quản lý đề kiểm tra cho các bộ từ vựng đã bật Test.
        </p>
      </div>
      <button
        onClick={() => {
          setEditingTestId('');
          setEditingQuestionIndex(-1);
          setTestTitle('');
          setTestReminder('');
          setTestDueDate('');
          setTestQuestions([]);
          setSelectedTestSetId('');
          setIsCreatingTest(true);
          setTestPanelTab('form');
        }}
        className="px-4 py-2.5 rounded-xl bg-indigo-600 text-white font-semibold text-sm"
      >
        + Tạo đề mới
      </button>
    </div>

    {!isCreatingTest && (
      <div className="flex flex-wrap gap-2 border-b border-slate-200 pb-3">
        <button
          type="button"
          onClick={() => setTestPanelTab('list')}
          className={`rounded-xl px-4 py-2 text-sm font-semibold ${testPanelTab === 'list' ? 'bg-indigo-600 text-white' : 'bg-white border border-slate-200 text-slate-600'}`}
        >
          Danh sách đề ({vocabTests.length})
        </button>
        <button
          type="button"
          onClick={() => setTestPanelTab('results')}
          className={`rounded-xl px-4 py-2 text-sm font-semibold ${testPanelTab === 'results' ? 'bg-indigo-600 text-white' : 'bg-white border border-slate-200 text-slate-600'}`}
        >
          Kết quả ({vocabTestResults.length})
        </button>
      </div>
    )}

{isCreatingTest && testPanelTab === 'form' && (
  <div className="rounded-2xl border border-indigo-200 bg-white p-5 space-y-5">
    <h3 className="text-lg font-bold text-slate-800">
      {editingTestId ? 'Chỉnh sửa bài kiểm tra' : 'Tạo bài kiểm tra mới'}
    </h3>
    {renderTestSaveActions('top')}

    <div>
      <label className="block text-sm font-semibold mb-2">
        Tên bài kiểm tra
      </label>
      <input
        value={testTitle}
        onChange={(e) => setTestTitle(e.target.value)}
        placeholder="Ví dụ: Unit 1 Vocabulary Test"
        className="w-full rounded-xl border border-slate-300 px-4 py-3"
      />
    </div>

    <div>
      <label className="block text-sm font-semibold mb-2">
        Thông báo / lời nhắc cho học sinh
      </label>
      <textarea
        value={testReminder}
        onChange={(e) => setTestReminder(e.target.value)}
        placeholder="Ví dụ: Các bạn hoàn thành bài Test Unit 2 trước thứ Sáu nhé!"
        rows={3}
        className="w-full rounded-xl border border-slate-300 px-4 py-3"
      />
      <p className="mt-1 text-xs text-slate-500">Để trống nếu không cần hiển thị thông báo.</p>
    </div>

    <div>
      <label className="block text-sm font-semibold mb-2">
        Hạn hoàn thành (không bắt buộc)
      </label>
      <input
        type="date"
        value={testDueDate}
        onChange={(e) => setTestDueDate(e.target.value)}
        className="w-full rounded-xl border border-slate-300 px-4 py-3"
      />
    </div>

    <div>
      <label className="block text-sm font-semibold mb-2">
        Bộ từ vựng
      </label>
      <select
        value={selectedTestSetId}
        onChange={(e) => setSelectedTestSetId(e.target.value)}
        className="w-full rounded-xl border border-slate-300 px-4 py-3"
      >
        <option value="">-- Chọn bộ từ vựng đã bật Test --</option>
        {sets
          .filter((set) => set.testEnabled !== false)
          .map((set) => (
            <option key={set.id} value={set.id}>
              {set.title}
            </option>
          ))}
      </select>
    </div>

    <div className="rounded-xl border border-dashed border-emerald-300 bg-emerald-50/60 p-4 space-y-3">
      <div>
        <p className="font-semibold text-emerald-900">Nhập câu hỏi từ Excel</p>
        <p className="mt-1 text-xs text-slate-600">Sheet đầu tiên cần có các cột: Question, Type, Option1, Option2, Option3, Option4, Answer. Type dùng MCQ hoặc Fill. Câu hỏi trong file sẽ thay thế danh sách câu hỏi hiện tại trong biểu mẫu.</p>
      </div>
      <div className="flex flex-wrap items-center gap-3">
        <label className="inline-flex cursor-pointer items-center rounded-lg bg-emerald-700 px-4 py-2.5 text-sm font-semibold text-white hover:bg-emerald-800">
          Chọn file Excel
          <input type="file" accept=".xlsx,.xls,.csv" onChange={handleTestExcelImport} className="hidden" />
        </label>
        {testExcelFileName && <span className="text-sm text-emerald-800">Đã đọc: {testExcelFileName}</span>}
      </div>
      {testExcelError && <pre className="whitespace-pre-wrap rounded-lg bg-amber-50 p-3 text-xs text-amber-800">{testExcelError}</pre>}
      <button type="button" onClick={async () => {
        const XLSX=await import('xlsx');
        const sample = [
          ['Question', 'Type', 'Option1', 'Option2', 'Option3', 'Option4', 'Answer'],
          ['What is the opposite of hot?', 'MCQ', 'cold', 'warm', 'big', 'fast', 'cold'],
          ['She is ___ a book.', 'Fill', '', '', '', '', 'reading']
        ];
        const ws = XLSX.utils.aoa_to_sheet(sample);
        const wb = XLSX.utils.book_new();
        XLSX.utils.book_append_sheet(wb, ws, 'Test Questions');
        XLSX.writeFile(wb, 'VocabMaster_Test_Template.xlsx');
      }} className="text-sm font-semibold text-emerald-800 underline">Tải file Excel mẫu</button>
    </div>

    <fieldset disabled={editingQuestionIndex >= 0} className="space-y-3 disabled:opacity-40">    <div>
      <label className="block text-sm font-semibold mb-2">
        Loại câu hỏi
      </label>
      <select
        value={testQuestionType}
        onChange={(e) => {
          setTestQuestionType(e.target.value);
          setTestQuestionAnswer('');
        }}
        className="w-full rounded-xl border border-slate-300 px-4 py-3"
      >
        <option value="mcq">Trắc nghiệm (MCQ)</option>
        <option value="fill">Điền từ</option>
      </select>
    </div>

    <div>
      <label className="block text-sm font-semibold mb-2">
        Nội dung câu hỏi
      </label>
      <textarea
        value={testQuestionPrompt}
        onChange={(e) => setTestQuestionPrompt(e.target.value)}
        placeholder="Nhập câu hỏi..."
        className="w-full rounded-xl border border-slate-300 px-4 py-3"
        rows={3}
      />
    </div>

    {testQuestionType === 'mcq' && (
      <div className="space-y-3">
        <p className="text-sm font-semibold">Bốn lựa chọn</p>
        {testQuestionOptions.map((option, index) => (
          <input
            key={index}
            value={option}
            onChange={(e) =>
              setTestQuestionOptions((previous) =>
                previous.map((item, i) =>
                  i === index ? e.target.value : item
                )
              )
            }
            placeholder={`Lựa chọn ${index + 1}`}
            className="w-full rounded-xl border border-slate-300 px-4 py-3"
          />
        ))}
      </div>
    )}

    <div>
      <label className="block text-sm font-semibold mb-2">
        Đáp án đúng
      </label>
      <input
        value={testQuestionAnswer}
        onChange={(e) => setTestQuestionAnswer(e.target.value)}
        placeholder={
          testQuestionType === 'mcq'
            ? 'Nhập chính xác một lựa chọn ở trên'
            : 'Nhập từ hoặc đáp án đúng'
        }
        className="w-full rounded-xl border border-slate-300 px-4 py-3"
      />
    </div>

    <button
      type="button"
      onClick={handleAddTestQuestion}
      className="rounded-xl bg-emerald-600 px-4 py-3 font-semibold text-white"
    >
      {editingQuestionIndex >= 0 ? 'Cập nhật câu hỏi' : '+ Thêm câu hỏi'}
    </button>

</fieldset>
    <div className="rounded-xl bg-slate-50 p-4">
      <p className="font-semibold text-slate-700">
        Danh sách câu hỏi ({testQuestions.length})
      </p>

      {testQuestions.length === 0 ? (
        <p className="mt-2 text-sm text-slate-500">Chưa có câu hỏi nào.</p>
      ) : (
        <div className="mt-4 space-y-3">
          <div className="hidden grid-cols-[minmax(0,1.5fr)_minmax(0,1.4fr)_minmax(130px,0.8fr)_112px] gap-4 rounded-xl bg-slate-200/70 px-4 py-3 text-xs font-extrabold uppercase tracking-wide text-slate-600 lg:grid">
            <span>Nội dung câu hỏi</span><span>Các lựa chọn</span><span>Đáp án đúng</span><span className="text-center">Thao tác</span>
          </div>
          {testQuestions.map((question, index) => (
            <div key={index} className="grid gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm transition hover:border-indigo-200 sm:p-5 lg:grid-cols-[minmax(0,1.5fr)_minmax(0,1.4fr)_minmax(130px,0.8fr)_112px] lg:items-start lg:gap-4">
              {editingQuestionIndex === index ? <div className="space-y-3 lg:col-span-4">
                <p className="font-bold text-indigo-700">Sửa câu {index + 1}</p>
    <div>
      <label className="block text-sm font-semibold mb-2">
        Loại câu hỏi
      </label>
      <select
        value={testQuestionType}
        onChange={(e) => {
          setTestQuestionType(e.target.value);
          setTestQuestionAnswer('');
        }}
        className="w-full rounded-xl border border-slate-300 px-4 py-3"
      >
        <option value="mcq">Trắc nghiệm (MCQ)</option>
        <option value="fill">Điền từ</option>
      </select>
    </div>

    <div>
      <label className="block text-sm font-semibold mb-2">
        Nội dung câu hỏi
      </label>
      <textarea
        value={testQuestionPrompt}
        onChange={(e) => setTestQuestionPrompt(e.target.value)}
        placeholder="Nhập câu hỏi..."
        className="w-full rounded-xl border border-slate-300 px-4 py-3"
        rows={3}
      />
    </div>

    {testQuestionType === 'mcq' && (
      <div className="space-y-3">
        <p className="text-sm font-semibold">Bốn lựa chọn</p>
        {testQuestionOptions.map((option, index) => (
          <input
            key={index}
            value={option}
            onChange={(e) =>
              setTestQuestionOptions((previous) =>
                previous.map((item, i) =>
                  i === index ? e.target.value : item
                )
              )
            }
            placeholder={`Lựa chọn ${index + 1}`}
            className="w-full rounded-xl border border-slate-300 px-4 py-3"
          />
        ))}
      </div>
    )}

    <div>
      <label className="block text-sm font-semibold mb-2">
        Đáp án đúng
      </label>
      <input
        value={testQuestionAnswer}
        onChange={(e) => setTestQuestionAnswer(e.target.value)}
        placeholder={
          testQuestionType === 'mcq'
            ? 'Nhập chính xác một lựa chọn ở trên'
            : 'Nhập từ hoặc đáp án đúng'
        }
        className="w-full rounded-xl border border-slate-300 px-4 py-3"
      />
    </div>

    <button
      type="button"
      onClick={handleAddTestQuestion}
      className="rounded-xl bg-emerald-600 px-4 py-3 font-semibold text-white"
    >
      {editingQuestionIndex >= 0 ? 'Cập nhật câu hỏi' : '+ Thêm câu hỏi'}
    </button>

<button type="button" className="rounded-xl border px-4 py-3 ml-2" onClick={()=>{setEditingQuestionIndex(-1);setTestQuestionPrompt('');setTestQuestionAnswer('');setTestQuestionOptions(['','','','']);}}>Hủy sửa</button></div> : <>
              <div className="min-w-0">
                <p className="mb-1 text-xs font-bold uppercase tracking-wide text-slate-400">Câu {index + 1} · {question.type === 'mcq' ? 'Trắc nghiệm' : question.type === 'fill' ? 'Điền từ' : question.type || 'Câu hỏi'}</p>
                <p className="break-words font-semibold leading-6 text-slate-800">{question.prompt}</p>
              </div>
              <div className="min-w-0">
                <p className="mb-1 text-xs font-bold text-slate-400 lg:hidden">Các lựa chọn</p>
                {question.type === 'mcq' && question.options?.length ? (
                  <div className="grid gap-1.5">
                    {question.options.map((option, optionIndex) => (
                      <div key={`${optionIndex}-${option}`} className={`flex min-w-0 items-start gap-2 rounded-lg px-2.5 py-1.5 text-sm ${option === question.answer ? 'bg-emerald-50 font-semibold text-emerald-800 ring-1 ring-emerald-200' : 'bg-slate-50 text-slate-600'}`}>
                        <span className="shrink-0 font-extrabold">{String.fromCharCode(65 + optionIndex)}.</span>
                        <span className="min-w-0 break-words">{option || '—'}</span>
                        {option === question.answer && <span className="ml-auto shrink-0 text-xs">✓</span>}
                      </div>
                    ))}
                  </div>
                ) : <span className="text-sm text-slate-400">Không có lựa chọn</span>}
              </div>
              <div className="min-w-0">
                <p className="mb-1 text-xs font-bold text-slate-400 lg:hidden">Đáp án đúng</p>
                <span className="inline-flex max-w-full break-words rounded-lg bg-emerald-100 px-3 py-2 text-sm font-extrabold text-emerald-800">{question.answer}</span>
              </div>
              <div className="flex items-center gap-2 lg:justify-end">
                <button type="button" disabled={editingQuestionIndex >= 0} onClick={() => handleEditTestQuestion(index)} className="inline-flex min-w-[52px] items-center justify-center rounded-lg bg-indigo-50 px-3 py-2 text-sm font-bold text-indigo-700 transition hover:bg-indigo-100">Sửa</button>
                <button type="button" disabled={editingQuestionIndex >= 0} onClick={() => { if (window.confirm(`Bạn có chắc muốn xóa câu ${index + 1}?`)) setTestQuestions(previous => previous.filter((_, i) => i !== index)); }} className="inline-flex min-w-[52px] items-center justify-center rounded-lg bg-rose-50 px-3 py-2 text-sm font-bold text-rose-700 transition hover:bg-rose-100">Xóa</button>
              </div>
              </>}
            </div>
          ))}
        </div>
      )}
    </div>

    {renderTestSaveActions('bottom')}
  </div>
)}

{!isCreatingTest && testPanelTab === 'list' && (
  <div className="space-y-4">
    <div className="grid gap-3 rounded-2xl border border-slate-200 bg-white p-4 md:grid-cols-[minmax(0,1fr)_180px_180px]">
      <label className="relative block">
        <Search className="absolute left-3 top-3 h-4 w-4 text-slate-400" />
        <input value={testSearch} onChange={(e) => { setTestSearch(e.target.value); setTestPage(1); }} placeholder="Tìm tên đề hoặc bộ từ vựng..." className="w-full rounded-xl border border-slate-200 py-2.5 pl-9 pr-3 text-sm outline-none focus:border-indigo-400 focus:ring-2 focus:ring-indigo-100" />
      </label>
      <select value={testStageFilter} onChange={(e) => { setTestStageFilter(e.target.value); setTestPage(1); }} className="rounded-xl border border-slate-200 px-3 py-2.5 text-sm text-slate-700">
        <option value="all">Tất cả Stage / nhóm</option>{groupOptions.map(group => <option key={group} value={group.toLowerCase()}>{group}</option>)}
      </select>
      <select value={testStatusFilter} onChange={(e) => { setTestStatusFilter(e.target.value); setTestPage(1); }} className="rounded-xl border border-slate-200 px-3 py-2.5 text-sm text-slate-700">
        <option value="all">Tất cả trạng thái</option><option value="published">Đang bật</option><option value="draft">Đang tắt</option>
      </select>
    </div>
    <div className="flex flex-wrap items-center justify-between gap-2 text-sm text-slate-500"><span>Hiển thị {filteredVocabTests.length ? (Math.min(testPage, totalTestPages)-1)*TESTS_PER_PAGE+1 : 0}–{Math.min(testPage, totalTestPages)*TESTS_PER_PAGE > filteredVocabTests.length ? filteredVocabTests.length : Math.min(testPage, totalTestPages)*TESTS_PER_PAGE} trong {filteredVocabTests.length} đề</span><button type="button" onClick={() => { setTestSearch(''); setTestStageFilter('all'); setTestStatusFilter('all'); setTestPage(1); }} className="font-semibold text-indigo-600 hover:text-indigo-800">Xóa bộ lọc</button></div>
    {filteredVocabTests.length === 0 ? (
      <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-10 text-center"><BookOpen className="mx-auto mb-3 h-9 w-9 text-indigo-300"/><p className="font-semibold text-slate-700">{vocabTests.length ? 'Không tìm thấy đề phù hợp' : 'Chưa có bài kiểm tra nào'}</p><p className="mt-1 text-sm text-slate-500">{vocabTests.length ? 'Thử đổi từ khóa hoặc bộ lọc.' : 'Nhấn “Tạo đề mới” để bắt đầu.'}</p></div>
    ) : (
      <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white">
        <div className="hidden grid-cols-[minmax(0,1.8fr)_100px_130px_220px] gap-3 bg-slate-50 px-4 py-3 text-xs font-bold uppercase tracking-wide text-slate-500 md:grid"><span>Tên bài kiểm tra</span><span>Số câu</span><span>Trạng thái</span><span className="text-right">Thao tác</span></div>
        <div className="divide-y divide-slate-100">{pagedVocabTests.map((test) => {
          const set = sets.find((item) => item.id === test.setId);
          const enabled = test.enabled !== false;
          return <div key={test.id} className="grid gap-3 px-4 py-4 transition hover:bg-slate-50/70 md:grid-cols-[minmax(0,1.8fr)_100px_130px_220px] md:items-center">
            <div className="min-w-0"><h3 className="truncate font-bold text-slate-800">{test.title || 'Bài kiểm tra chưa có tên'}</h3><p className="mt-1 truncate text-xs text-slate-500">{set?.title || test.setTitle || 'Chưa gắn bộ từ vựng'}{(set?.groups?.length ? set.groups : (set?.stage ? [set.stage] : [])).length ? ` · ${(set?.groups?.length ? set.groups : [set.stage]).join(', ')}` : ''}</p></div>
            <div className="text-sm text-slate-600"><span className="md:hidden text-slate-400">Số câu: </span>{test.questions?.length || 0}</div>
            <div><span className={`inline-flex rounded-full px-2.5 py-1 text-xs font-bold ${enabled ? 'bg-emerald-50 text-emerald-700' : 'bg-amber-50 text-amber-700'}`}><span className="mr-1">●</span>{enabled ? 'Đang bật' : 'Đang tắt'}</span></div>
            <div className="flex flex-wrap gap-2 md:justify-end"><button type="button" onClick={() => handleEditTest(test)} className="rounded-lg bg-indigo-50 px-3 py-2 text-sm font-semibold text-indigo-700 hover:bg-indigo-100">Sửa</button><button type="button" onClick={() => handleDeleteTest(test)} className="rounded-lg bg-rose-50 px-3 py-2 text-sm font-semibold text-rose-600 hover:bg-rose-100">Xóa</button></div>
          </div>;
        })}</div>
        {totalTestPages > 1 && <div className="flex items-center justify-between border-t border-slate-100 px-4 py-3"><span className="text-xs text-slate-500">Trang {Math.min(testPage,totalTestPages)} / {totalTestPages}</span><div className="flex gap-2"><button type="button" disabled={testPage <= 1} onClick={() => setTestPage(p => Math.max(1,p-1))} className="rounded-lg border px-3 py-1.5 text-sm disabled:opacity-40">Trước</button><button type="button" disabled={testPage >= totalTestPages} onClick={() => setTestPage(p => Math.min(totalTestPages,p+1))} className="rounded-lg border px-3 py-1.5 text-sm disabled:opacity-40">Sau</button></div></div>}
      </div>
    )}
  </div>
)}

{/* KẾT QUẢ BÀI KIỂM TRA */}
{!isCreatingTest && testPanelTab === 'results' && (
<div className="space-y-5">
  <section className="rounded-2xl border border-slate-200 bg-white p-4 space-y-4">
    <div><h3 className="font-bold text-slate-800">Phân tích kết quả học tập</h3><p className="mt-1 text-sm text-slate-500">Lọc theo bài kiểm tra, lớp và khoảng thời gian. Mức đạt mặc định: từ 70%.</p></div>
    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
      <select value={analyticsTestFilter} onChange={e => setAnalyticsTestFilter(e.target.value)} className="rounded-xl border border-slate-300 px-3 py-2 text-sm"><option value="">Tất cả bài kiểm tra</option>{vocabTests.map(t => <option key={t.id} value={t.id}>{t.title || t.testTitle || 'Bài kiểm tra'}</option>)}</select>
      <select value={analyticsClassFilter} onChange={e => setAnalyticsClassFilter(e.target.value)} className="rounded-xl border border-slate-300 px-3 py-2 text-sm"><option value="">Tất cả lớp</option>{analyticsClasses.map(c => <option key={c} value={c}>{c}</option>)}</select>
      <label className="text-xs text-slate-500">Từ ngày<input type="date" value={analyticsFrom} onChange={e => setAnalyticsFrom(e.target.value)} className="mt-1 block w-full rounded-xl border border-slate-300 px-3 py-2 text-sm text-slate-700" /></label>
      <label className="text-xs text-slate-500">Đến ngày<input type="date" value={analyticsTo} onChange={e => setAnalyticsTo(e.target.value)} className="mt-1 block w-full rounded-xl border border-slate-300 px-3 py-2 text-sm text-slate-700" /></label>
    </div>
    <button type="button" onClick={() => { setAnalyticsTestFilter(''); setAnalyticsClassFilter(''); setAnalyticsFrom(''); setAnalyticsTo(''); }} className="text-sm font-semibold text-indigo-600">Xóa bộ lọc</button>
    <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
      <div className="rounded-xl bg-indigo-50 p-4"><p className="text-xs text-indigo-700">Lượt làm bài</p><p className="mt-1 text-2xl font-bold text-indigo-900">{filteredAnalyticsResults.length}</p></div>
      <div className="rounded-xl bg-sky-50 p-4"><p className="text-xs text-sky-700">Điểm trung bình</p><p className="mt-1 text-2xl font-bold text-sky-900">{analyticsAverage}%</p></div>
      <div className="rounded-xl bg-emerald-50 p-4"><p className="text-xs text-emerald-700">Tỷ lệ đạt (≥70%)</p><p className="mt-1 text-2xl font-bold text-emerald-900">{filteredAnalyticsResults.length ? Math.round(analyticsPassCount / filteredAnalyticsResults.length * 100) : 0}%</p></div>
      <div className="rounded-xl bg-amber-50 p-4"><p className="text-xs text-amber-700">Cần hỗ trợ</p><p className="mt-1 text-2xl font-bold text-amber-900">{analyticsStudentRows.filter(s => s.average < 70).length} HS</p></div>
    </div>
    <div><h4 className="mb-2 font-bold text-slate-800">Tổng hợp theo học sinh</h4>
      {analyticsStudentRows.length ? <div className="overflow-x-auto"><table className="w-full text-left text-sm"><thead className="bg-slate-50 text-slate-500"><tr><th className="p-3">Học sinh</th><th className="p-3">Mã HS</th><th className="p-3">Lớp</th><th className="p-3">Lượt làm</th><th className="p-3">Điểm TB</th><th className="p-3">Đánh giá</th></tr></thead><tbody className="divide-y">{analyticsStudentRows.map(s => <tr key={s.key}><td className="p-3 font-medium">{s.name}</td><td className="p-3">{s.code}</td><td className="p-3">{s.studentClass}</td><td className="p-3">{s.attempts}</td><td className="p-3 font-bold">{s.average}%</td><td className="p-3"><span className={`rounded-full px-2 py-1 text-xs font-semibold ${s.average >= 70 ? 'bg-emerald-50 text-emerald-700' : 'bg-amber-50 text-amber-700'}`}>{s.average >= 70 ? 'Đạt' : 'Cần hỗ trợ'}</span></td></tr>)}</tbody></table></div> : <p className="py-4 text-sm text-slate-500">Chưa có dữ liệu phù hợp với bộ lọc.</p>}
    </div>
  </section>
  <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white">
  <div className="border-b border-slate-200 bg-slate-50 p-4">
    <h3 className="font-bold text-slate-800">Kết quả bài kiểm tra</h3>
    <p className="mt-1 text-sm text-slate-500">
      {vocabTestResults.length} lượt làm bài đã được ghi nhận
    </p>
  </div>
  {vocabTestResults.length === 0 ? (
    <p className="p-6 text-center text-sm text-slate-500">
      Chưa có học sinh nào nộp bài kiểm tra.
    </p>
  ) : (
    <div className="overflow-x-auto">
      <table className="w-full text-left text-sm">
        <thead className="bg-white text-slate-500">
          <tr>
            <th className="whitespace-nowrap px-4 py-3 font-semibold">Học sinh</th>
            <th className="whitespace-nowrap px-4 py-3 font-semibold">Mã HS</th>
            <th className="whitespace-nowrap px-4 py-3 font-semibold">Lớp</th>
            <th className="whitespace-nowrap px-4 py-3 font-semibold">Bài kiểm tra</th>
            <th className="whitespace-nowrap px-4 py-3 font-semibold">Điểm</th>
            <th className="whitespace-nowrap px-4 py-3 font-semibold">Tỉ lệ đúng</th>
            <th className="whitespace-nowrap px-4 py-3 font-semibold">Ngày làm</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-slate-100">
          {[...vocabTestResults]
            .sort((a, b) => String(b.createdAt || b.date || '').localeCompare(String(a.createdAt || a.date || '')))
            .slice(0, showAllTestResults ? undefined : 5)
            .map((result, index) => (
              <tr key={result.id || `${result.studentCode || 'student'}-${result.testId || 'test'}-${index}`} className="hover:bg-slate-50">
                <td className="whitespace-nowrap px-4 py-3 font-medium text-slate-800">{result.studentName || '—'}</td>
                <td className="whitespace-nowrap px-4 py-3 text-slate-600">{result.studentCode || '—'}</td>
                <td className="whitespace-nowrap px-4 py-3 text-slate-600">{result.studentClass || '—'}</td>
                <td className="min-w-40 px-4 py-3 text-slate-700">{result.testTitle || '—'}</td>
                <td className="whitespace-nowrap px-4 py-3 font-semibold text-slate-800">{result.score ?? 0}/{result.total ?? 0}</td>
                <td className="whitespace-nowrap px-4 py-3">
                  <span className="rounded-full bg-indigo-50 px-2.5 py-1 font-semibold text-indigo-700">{result.percentage ?? 0}%</span>
                </td>
                <td className="whitespace-nowrap px-4 py-3 text-slate-600">{result.date || (result.createdAt ? String(result.createdAt).slice(0, 10) : '—')}</td>
              </tr>
            ))}
        </tbody>
      </table>
    </div>
  )}
  {vocabTestResults.length > 5 && (
    <div className="border-t border-slate-200 p-3 text-center">
      <button
        type="button"
        onClick={() => setShowAllTestResults(previous => !previous)}
        className="rounded-lg px-4 py-2 text-sm font-semibold text-indigo-600 hover:bg-indigo-50"
      >
        {showAllTestResults ? 'Thu gọn kết quả' : `Xem thêm ${vocabTestResults.length - 5} lượt`}
      </button>
    </div>
  )}
</div>
</div>
)}
</div>
) : activeTab === 'sets' ? (

  /* TAB 1: SETS LIST */

  <>
<div className="vm-vocab-toolbar"><div><small>TEACHER STUDIO · VOCABULARY</small><h2>📚 Vocabulary Studio</h2></div>        <div className="flex flex-wrap gap-2">
          {!isCreatingSet && (
            <button
              onClick={() => {
                setSetTitle('');
                setSetDescription('');
                setIsCreatingSet(true);
              }}
              className="bg-emerald-500 hover:bg-emerald-600 text-white font-semibold px-4 py-2.5 rounded-xl shadow-lg transition-all flex items-center gap-2 text-sm"
            >
              <Plus className="w-5 h-5" />
              Tạo Bộ Từ Mới
            </button>
          )}
          <div className="relative">
  <div className="flex items-center gap-2">
    <button
      onClick={copyShareLink}
      className="bg-indigo-700 hover:bg-indigo-600 text-indigo-100 font-semibold px-4 py-2.5 rounded-xl transition-all flex items-center gap-2 text-sm border border-indigo-500/30"
    >
      {copiedLink ? (
        <Check className="w-4 h-4 text-emerald-400" />
      ) : (
        <Share2 className="w-4 h-4" />
      )}
      {copiedLink ? "Đã sao chép Link!" : "Sao Chép Link Học Sinh"}
    </button>

    <button
      onClick={() => setShowQRCode(!showQRCode)}
      className="bg-indigo-100 hover:bg-indigo-200 text-indigo-800 font-semibold px-4 py-2.5 rounded-xl transition-all flex items-center gap-2 text-sm border border-indigo-200"
    >
      <Grid className="w-4 h-4" />
      QR Code
    </button>
  </div>

  {showQRCode && selectedSetId && (
    <div className="absolute right-0 top-full mt-3 z-50 bg-white p-5 rounded-2xl shadow-xl border border-slate-200 w-72">
      <div className="text-center">
        <h4 className="font-bold text-slate-800 text-sm">
  {selectedSet?.title || 'Bài học'}
</h4>

        <p className="text-xs text-slate-500 mt-1 mb-4">
          Học sinh quét mã để mở bài học
        </p>

        <div className="flex justify-center">
          <QRCodeSVG
            value={`${window.location.origin}/?set=${selectedSetId}`}
            size={200}
            level="H"
          />
        </div>

        <button
          onClick={() => setShowQRCode(false)}
          className="mt-4 text-xs font-semibold text-slate-500 hover:text-slate-800"
        >
          Đóng
        </button>
      </div>
    </div>
  )}
</div>
          
        </div>
</div>
    {/* Search and library controls */}
    <div className="mb-5 bg-white rounded-2xl border border-slate-200 p-4 sm:p-5 space-y-4">
      <div className="flex flex-col lg:flex-row gap-3">
        <div className="relative flex-1 min-w-0">
          <Search className="w-5 h-5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="search"
            value={setSearch}
            onChange={(e) => { setSetSearch(e.target.value); setSetPage(1); }}
            placeholder="Tìm tên bộ từ, bài học, mô tả hoặc từ vựng..."
            className="w-full pl-10 pr-4 py-3 rounded-xl border border-slate-200 bg-slate-50 focus:bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:border-indigo-300 text-sm"
          />
          {setSearch && <button type="button" onClick={() => { setSetSearch(''); setSetPage(1); }} className="absolute right-3 top-1/2 -translate-y-1/2 text-xs font-semibold text-indigo-600 hover:text-indigo-800">Xóa</button>}
        </div>
        <div className="flex gap-2 items-center">
          <select
            value={setSort}
            onChange={(e) => { setSetSort(e.target.value); setSetPage(1); }}
            aria-label="Sắp xếp bộ từ"
            className="flex-1 lg:w-44 px-3 py-3 rounded-xl border border-slate-200 bg-white text-slate-700 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
          >
            <option value="recent">Mới cập nhật</option>
            <option value="az">Tên A–Z</option>
            <option value="words">Nhiều từ nhất</option>
          </select>
          <div className="flex rounded-xl border border-slate-200 p-1 bg-slate-50 shrink-0">
            <button type="button" onClick={() => setSetView('grid')} title="Dạng lưới" aria-label="Dạng lưới" className={`p-2 rounded-lg ${setView === 'grid' ? 'bg-indigo-100 text-indigo-700 shadow-sm' : 'text-slate-500 hover:bg-white'}`}><Grid className="w-4 h-4" /></button>
            <button type="button" onClick={() => setSetView('list')} title="Dạng danh sách" aria-label="Dạng danh sách" className={`px-3 py-2 rounded-lg text-xs font-semibold ${setView === 'list' ? 'bg-indigo-100 text-indigo-700 shadow-sm' : 'text-slate-500 hover:bg-white'}`}>Danh sách</button>
          </div>
        </div>
      </div>
      <div className="flex flex-col sm:flex-row sm:items-center gap-3">
        <label className="font-semibold text-sm text-slate-700 whitespace-nowrap">Lọc theo lớp / nhóm</label>
        <select
          value={selectedGroup}
          onChange={(e) => { setSelectedGroup(e.target.value); setSetPage(1); }}
          className="flex-1 px-4 py-2.5 rounded-xl border border-slate-200 bg-white text-slate-700 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
        >
          <option value="">Tất cả lớp / nhóm</option>
          {groupOptions.map((group) => <option key={group} value={group}>{group}</option>)}
        </select>
        {(setSearch || selectedGroup) && <button type="button" onClick={() => { setSetSearch(''); setSelectedGroup(''); setSetPage(1); }} className="text-sm font-semibold text-indigo-600 hover:text-indigo-800 whitespace-nowrap">Xóa bộ lọc</button>}
      </div>
    </div>

    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-4">
      <div>
        <h3 className="font-bold text-slate-800">Thư viện bộ từ</h3>
        <p className="text-sm text-slate-500 mt-0.5">{filteredSets.length === sets.length ? `${sets.length} bộ từ` : `${filteredSets.length} / ${sets.length} bộ từ phù hợp`}</p>
      </div>
      <p className="text-xs text-slate-500">{filteredSets.length ? `Hiển thị ${(setPage - 1) * SETS_PER_PAGE + 1}–${Math.min(setPage * SETS_PER_PAGE, filteredSets.length)} trong ${filteredSets.length}` : 'Không có kết quả'}</p>
    </div>

    {filteredSets.length === 0 ? (
      <div className="py-14 text-center bg-white rounded-2xl border border-dashed border-slate-300">
        <Search className="w-10 h-10 text-slate-300 mx-auto mb-3" />
        <p className="text-slate-700 font-semibold">Không tìm thấy bộ từ phù hợp</p>
        <p className="text-slate-500 text-sm mt-1">Thử từ khóa khác hoặc xóa bộ lọc.</p>
        <button type="button" onClick={() => { setSetSearch(''); setSelectedGroup(''); setSetPage(1); }} className="mt-4 px-4 py-2 bg-indigo-600 text-white rounded-xl text-sm font-semibold hover:bg-indigo-700">Xóa bộ lọc</button>
      </div>
    ) : (
      <div className={setView === 'grid' ? 'grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4' : 'flex flex-col gap-2'}>
        {paginatedSets.map((s) => (
          <div key={s.id} className={`bg-white rounded-2xl border transition ${setView === 'grid' ? 'p-4 sm:p-5 min-h-[158px] flex flex-col justify-between' : 'p-3 sm:px-4 sm:py-3 flex flex-col sm:flex-row sm:items-center gap-3'} ${selectedSetId === s.id ? 'border-indigo-300 ring-2 ring-indigo-100' : 'border-slate-200 hover:border-indigo-200 hover:shadow-sm'}`}>
            <div className={setView === 'list' ? 'flex items-center gap-3 min-w-0 flex-1' : 'min-w-0'}>
              {setView === 'list' && <div className={`hidden sm:flex shrink-0 w-10 h-10 rounded-xl items-center justify-center ${selectedSetId === s.id ? 'bg-indigo-100 text-indigo-700' : 'bg-slate-100 text-slate-500'}`}><BookOpen className="w-5 h-5" /></div>}
              <div className="min-w-0 flex-1">
                <div className="flex items-start gap-2 justify-between">
                  <h3 className="font-bold text-slate-900 text-base leading-snug break-words">{s.title}</h3>
                  <span className="shrink-0 text-xs font-semibold px-2 py-1 bg-slate-100 text-slate-600 rounded-lg">{s.terms?.length || 0} từ</span>
                </div>
                <p className={`text-slate-500 text-sm mt-1 ${setView === 'grid' ? 'line-clamp-2 min-h-10' : 'line-clamp-1'}`}>{s.description || 'Không có mô tả.'}</p>
                {(s.groups || []).length > 0 && <div className="flex flex-wrap gap-1.5 mt-2">{s.groups.map((group) => <span key={group} className="text-[11px] font-medium px-2 py-0.5 rounded-md bg-indigo-50 text-indigo-700">{group}</span>)}</div>}
              </div>
            </div>
            <div className={`flex items-center justify-between gap-2 ${setView === 'grid' ? 'pt-3 mt-3 border-t border-slate-100' : 'sm:shrink-0 sm:pl-3 sm:border-l sm:border-slate-100'}`}>
              <div className="flex items-center gap-1">
                <button type="button" onClick={() => handleStartEditSet(s)} className="p-2 text-slate-500 hover:text-indigo-600 hover:bg-indigo-50 rounded-lg transition" title="Sửa bộ từ"><Edit className="w-4 h-4" /></button>
                <button type="button" onClick={() => handleDeleteSet(s.id)} className="p-2 text-slate-500 hover:text-red-600 hover:bg-red-50 rounded-lg transition" title="Xóa bộ từ"><Trash2 className="w-4 h-4" /></button>
              </div>
              <button type="button" onClick={() => setSelectedSetId(s.id)} className={`px-3 py-2 rounded-lg text-xs font-semibold transition whitespace-nowrap ${selectedSetId === s.id ? 'bg-indigo-100 text-indigo-700' : 'bg-slate-100 text-slate-700 hover:bg-slate-200'}`}>{selectedSetId === s.id ? 'Đang chọn' : 'Chọn bộ từ'}</button>
            </div>
          </div>
        ))}
      </div>
    )}

    {totalSetPages > 1 && (
      <div className="mt-5 flex flex-col sm:flex-row items-center justify-between gap-3 bg-white border border-slate-200 rounded-xl p-3">
        <p className="text-sm text-slate-500">Trang {setPage} / {totalSetPages}</p>
        <div className="flex items-center gap-2">
          <button type="button" disabled={setPage === 1} onClick={() => setSetPage((page) => Math.max(1, page - 1))} className="px-3 py-2 rounded-lg border border-slate-200 text-sm font-medium disabled:opacity-40 disabled:cursor-not-allowed hover:bg-slate-50">Trước</button>
          {Array.from({ length: totalSetPages }, (_, i) => i + 1).filter((page) => page === 1 || page === totalSetPages || Math.abs(page - setPage) <= 1).map((page, i, visible) => (
            <span key={page} className="contents">
              {i > 0 && page - visible[i - 1] > 1 && <span className="px-1 text-slate-400">…</span>}
              <button type="button" onClick={() => setSetPage(page)} className={`min-w-9 px-3 py-2 rounded-lg text-sm font-semibold ${setPage === page ? 'bg-indigo-600 text-white' : 'border border-slate-200 text-slate-600 hover:bg-slate-50'}`}>{page}</button>
            </span>
          ))}
          <button type="button" disabled={setPage === totalSetPages} onClick={() => setSetPage((page) => Math.min(totalSetPages, page + 1))} className="px-3 py-2 rounded-lg border border-slate-200 text-sm font-medium disabled:opacity-40 disabled:cursor-not-allowed hover:bg-slate-50">Sau</button>
        </div>
      </div>
    )}
  </>
            
                    ) : activeTab === 'leaderboard' ? (
            /* TAB 2: LEADERBOARD & RESULTS */
            <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden shadow-sm">
              
<div className="p-4 bg-slate-50 border-b border-slate-200">
  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 items-end">

    {/* Lọc theo bài */}
    <div className="min-w-0">
      <label className="block text-sm font-semibold text-slate-700 mb-1.5">
        Lọc theo bài
      </label>
      <select
        value={selectedSetId}
        onChange={(e) => setSelectedSetId(e.target.value)}
        className="w-full min-w-0 px-3 py-2 rounded-lg border border-slate-300 bg-white text-sm focus:ring-2 focus:ring-indigo-500 outline-none"
      >
        <option value="">-- Tất cả bài tập --</option>
        {sets.map(s => (
          <option key={s.id} value={s.id}>{s.title}</option>
        ))}
      </select>
    </div>

    {/* Lọc theo học sinh */}
    <div className="min-w-0">
      <label className="block text-sm font-semibold text-slate-700 mb-1.5">
        Học sinh
      </label>
      <select
        value={selectedStudent}
        onChange={(e) => setSelectedStudent(e.target.value)}
        className="w-full min-w-0 px-3 py-2 rounded-lg border border-slate-300 bg-white text-sm outline-none"
      >
        <option value="">-- Tất cả học sinh --</option>
        {[...new Map(
          results.map(r => [
            r.studentCode,
            { code: r.studentCode, name: r.studentName }
          ])
        ).values()].map(student => (
          <option key={student.code} value={student.code}>
            {student.name} ({student.code})
          </option>
        ))}
      </select>
    </div>

    {/* Từ ngày */}
    <div className="min-w-0">
      <label className="block text-sm font-semibold text-slate-700 mb-1.5">
        Từ ngày
      </label>
      <input
        type="date"
        value={dateFrom}
        onChange={(e) => setDateFrom(e.target.value)}
        className="w-full min-w-0 px-3 py-2 rounded-lg border border-slate-300 bg-white text-sm outline-none"
      />
    </div>

    {/* Đến ngày */}
    <div className="min-w-0">
      <label className="block text-sm font-semibold text-slate-700 mb-1.5">
        Đến ngày
      </label>
      <input
        type="date"
        value={dateTo}
        onChange={(e) => setDateTo(e.target.value)}
        className="w-full min-w-0 px-3 py-2 rounded-lg border border-slate-300 bg-white text-sm outline-none"
      />
    </div>

    {/* Xóa bộ lọc */}
    <div className="min-w-0">
      <label className="block text-sm font-semibold text-slate-700 mb-1.5">
        Thao tác
      </label>
      <button
        onClick={() => {
          setSelectedSetId('');
          setSelectedStudent('');
          setDateFrom('');
          setDateTo('');
        }}
        className="w-full px-3 py-2 rounded-lg bg-white border border-slate-300 text-sm font-semibold text-slate-600 hover:bg-slate-100 transition"
      >
        Xóa bộ lọc
      </button>
    </div>

    {/* Tổng lượt nộp bài */}
    <div className="min-w-0 rounded-lg border border-indigo-100 bg-indigo-50 px-4 py-3">
      <div className="text-sm text-slate-600">Tổng lượt nộp bài</div>
      <div className="text-xl font-bold text-indigo-700">
        {filteredResults.length}
      </div>
    </div>

  </div>
</div>

              <div className="overflow-x-auto">
                <div className="mb-4 flex items-center justify-between gap-3">
  <span className="text-sm text-slate-600">
    Đã chọn {selectedResultIds.length} kết quả
  </span>

  <button
  type="button"
  onClick={handleDeleteSelectedResults}
  disabled={selectedResultIds.length === 0}
  style={{
    fontSize: '14px',
    padding: '8px 14px',
    width: 'auto',
    minWidth: '0',
    maxWidth: '100%',
    lineHeight: '1.4',
    whiteSpace: 'nowrap',
    borderRadius: '8px',
    backgroundColor: '#e11d48',
    color: '#ffffff',
    fontWeight: 600,
    border: 'none',
    cursor: selectedResultIds.length === 0 ? 'not-allowed' : 'pointer',
    opacity: selectedResultIds.length === 0 ? 0.5 : 1
  }}
>
  Xóa kết quả đã chọn ({selectedResultIds.length})
</button>
</div>
<div className="vm-results-scroll" tabIndex={0} aria-label="Bảng kết quả học tập">                <table className="vm-results-table">
                  <colgroup><col style={{width: "8%"}} /><col style={{width: "18%"}} /><col style={{width: "20%"}} /><col style={{width: "12%"}} /><col style={{width: "6%"}} /><col style={{width: "9%"}} /><col style={{width: "9%"}} /><col style={{width: "8%"}} /><col style={{width: "10%"}} /></colgroup>
<thead className="vm-results-head"><tr><th scope="col">Chọn</th><th scope="col">Học sinh</th><th scope="col">Bộ từ vựng</th><th scope="col">Chế độ</th><th scope="col">Lượt</th><th scope="col">Cao nhất</th><th scope="col">Gần nhất</th><th scope="col">Tỷ lệ</th><th scope="col">Thời gian</th></tr></thead>
                  <tbody className="divide-y divide-slate-100">
                    {filteredResults.length === 0 ? (
                      <tr>
                        <td colSpan={9} className="py-8 text-center text-slate-400">
                          Chưa có kết quả nộp bài nào từ học sinh.
                        </td>
                      </tr>
                    ) : (
                      filteredResults.map((r, idx) => (
<tr key={r.id || idx} className="hover:bg-slate-50 transition">
  <td className="py-3 px-4 text-center">
  <input
    type="checkbox"
    checked={selectedResultIds.includes(r.id)}
    onChange={(e) => {
      const isChecked = e.target.checked;

      setSelectedResultIds((prev) =>
        isChecked
          ? prev.includes(r.id)
            ? prev
            : [...prev, r.id]
          : prev.filter((id) => id !== r.id)
      );
    }}
    style={{
      width: '18px',
      height: '18px',
      cursor: 'pointer',
      accentColor: '#4f46e5',
      display: 'inline-block'
    }}
    aria-label={`Chọn kết quả của ${r.studentName || 'học sinh'}`}
  />
  <span className="vm-results-index">{idx + 1}</span>
</td>
                            <td><div className="vm-results-name">{r.studentName || 'Chưa xác định'}</div><div className="vm-results-class">{r.studentClass || '—'}</div></td>
{/* Bộ từ vựng */}
<td className="py-3 px-4 text-slate-600">
  {r.setTitle}
</td>
                          <td className="py-3 px-4">
                            <span className={`vm-results-mode ${r.mode === "quiz" ? "quiz" : r.mode === "matching" ? "matching" : r.mode === "spelling" ? "spelling" : "flashcards"}`}>
                              {r.mode === 'quiz' ? 'Trắc nghiệm' : r.mode === 'matching' ? 'Nối từ' : r.mode === 'spelling' ? 'Chính tả' : 'Thẻ nhớ'}
                            </span>
                          </td>

{/* Số lần làm */}
<td className="py-3 px-4 text-center font-semibold text-slate-700">
  {r.attempts ?? 1}
</td>

{/* Điểm cao nhất */}
<td className="vm-results-score">
  {r.bestScore ?? r.score ?? 0} / {r.bestTotal ?? r.total ?? 0}
</td>
{/* Điểm lần gần nhất */}
<td className="vm-results-score">
  {r.lastScore ?? r.score ?? 0} / {r.lastTotal ?? r.total ?? 0}
</td>
                          <td className="py-3 px-4 text-center">
                            <span className={`px-2 py-0.5 rounded-full font-bold text-xs ${
                              (r.bestPercentage ?? r.percentage ?? 0) >= 80 ? 'bg-emerald-100 text-emerald-700' :
                              (r.bestPercentage ?? r.percentage ?? 0) >= 50 ? 'bg-amber-100 text-amber-700' : 'bg-rose-100 text-rose-700'
                            }`}>
                             {r.bestPercentage ?? r.percentage ?? 0}%
                            </span>
                          </td>
                          <td className="vm-results-time">
                            {(r.lastAttemptAt || r.timestamp)
  ? new Date(r.lastAttemptAt || r.timestamp).toLocaleString('vi-VN')
  : 'Vừa xong'}
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table></div>
              </div>
            </div>
          ) : (
            /* TAB 3: STUDENT ROSTER */
            <div className="space-y-6">

{/* Import danh sách học sinh từ Excel/CSV */}
<div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm space-y-4">
  <div>
    <h3 className="text-lg font-bold text-slate-800">
      Nhập danh sách từ Excel / CSV
    </h3>
    <p className="text-sm text-slate-500 mt-1">
      Chọn file có các cột: Mã học sinh, Họ và tên, Lớp.
      Mã đã tồn tại sẽ được bỏ qua.
    </p>
  </div>

  <div className="flex flex-col sm:flex-row gap-3 sm:items-center">
    <input
      type="file"
      accept=".xlsx,.xls,.csv"
      onChange={handleRosterFileChange}
      disabled={isImporting}
      className="block w-full text-sm text-slate-600 file:mr-3 file:py-2 file:px-4 file:rounded-lg file:border-0 file:bg-indigo-50 file:text-indigo-700 file:font-semibold hover:file:bg-indigo-100"
    />

    {importedStudents.length > 0 && (
      <button
        type="button"
        disabled={isImporting}
        onClick={handleImportRosterStudents}
        className="shrink-0 px-5 py-2.5 bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white rounded-xl text-sm font-bold transition"
      >
        {isImporting ? 'Đang nhập...' : `Nhập ${importedStudents.length} học sinh`}
      </button>
    )}
  </div>

  {vocabImportError && (
    <div className="p-3 rounded-xl bg-amber-50 border border-amber-200 text-amber-800 text-sm">
      {vocabImportError}
    </div>
  )}

  {importedStudents.length > 0 && (
    <div className="space-y-3">
      <div className="flex justify-between items-center gap-2">
        <h4 className="font-semibold text-slate-700">
          Xem trước dữ liệu
        </h4>
        <button
          type="button"
          disabled={isImporting}
          onClick={() => {
            setImportedStudents([]);
            setVocabImportError('');
          }}
          className="text-sm text-slate-500 hover:text-red-600"
        >
          Hủy file
        </button>
      </div>

      <div className="overflow-x-auto border border-slate-200 rounded-xl">
        <table className="w-full table-fixed text-sm text-left">
          <colgroup>
  <col className="w-[7%]" />
  <col className="w-[18%]" />
  <col className="w-[18%]" />
  <col className="w-[12%]" />
  <col className="w-[27%]" />
  <col className="w-[18%]" />
</colgroup>
          <thead className="bg-slate-50 text-slate-600">
            <tr>
              <th className="p-3">Dòng</th>
              <th className="p-3">Mã học sinh</th>
              <th className="p-3">Họ và tên</th>
              <th className="p-3">Lớp</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {importedStudents.slice(0, 10).map((student, index) => (
              <tr key={`${student.code}-${index}`}>
                <td className="p-3 text-slate-500">
                  {student.rowNumber}
                </td>
                <td className="p-3 font-semibold text-indigo-700">
                  {student.code}
                </td>
                <td className="p-3">{student.name}</td>
                <td className="p-3">{student.className}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {importedStudents.length > 10 && (
        <p className="text-xs text-slate-500">
          Đang hiển thị 10 dòng đầu tiên trong tổng số {importedStudents.length} học sinh hợp lệ.
        </p>
      )}

      <p className="text-xs text-slate-500">
        Hãy kiểm tra dữ liệu trước khi nhấn nút nhập. Các mã trùng sẽ được xử lý khi nhập.
      </p>
      <div className="flex flex-wrap justify-end gap-3 border-t border-slate-100 pt-3">
        <button type="button" disabled={isImporting} onClick={handleImportRosterStudents}
          className="px-5 py-2.5 bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white rounded-xl text-sm font-bold transition">
          {isImporting ? 'Đang nhập...' : `Nhập ${importedStudents.length} học sinh`}
        </button>
      </div>
    </div>
  )}
</div>
                            <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm">
                <h3 className="text-lg font-bold text-slate-800 mb-4">
                  {editingRosterCode
                    ? 'Chỉnh sửa học sinh'
                    : 'Thêm học sinh mới'}
                </h3>

                <form
                  onSubmit={handleSaveRosterStudent}
                  className="grid grid-cols-1 md:grid-cols-3 gap-4"
                >
                  <div>
                    <label className="block text-sm font-semibold text-slate-600 mb-1">
                      Mã đăng nhập
                    </label>
                    <input
                      required
                      value={rosterCode}
                      onChange={(e) => setRosterCode(e.target.value)}
                      disabled={Boolean(editingRosterCode)}
                      placeholder="Ví dụ: 5A1_NAM01"
                      className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm outline-none focus:ring-2 focus:ring-indigo-500 disabled:bg-slate-100"
                    />
                  </div>
                  <div>
                    <label className="block text-sm font-semibold text-slate-600 mb-1">
                      Họ và tên
                    </label>
                    <input
                      required
                      value={rosterName}
                      onChange={(e) => setRosterName(e.target.value)}
                      placeholder="Nhập họ tên học sinh"
                      className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm outline-none focus:ring-2 focus:ring-indigo-500"
                    />
                  </div>

                  <div>
                    <label className="block text-sm font-semibold text-slate-600 mb-1">
                      Lớp
                    </label>
                    <input
                      required
                      value={rosterClass}
                      onChange={(e) => setRosterClass(e.target.value)}
                      placeholder="Ví dụ: 5A1"
                      className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm outline-none focus:ring-2 focus:ring-indigo-500"
                    />
                  </div>

                  <section className="md:col-span-3 rounded-2xl border border-indigo-100 bg-indigo-50/50 p-4 sm:p-5" aria-label="Nhóm học tập">
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div className="min-w-0 flex-1">
                        <h4 className="font-bold text-slate-800">Nhóm / chương trình học</h4>
                        <p className="mt-1 text-xs leading-relaxed text-slate-500">Chọn một hoặc nhiều nhóm để cấp quyền học Vocabulary và Grammar. Khác với ô Lớp ở trên.</p>
                      </div>
                      <button type="button" aria-expanded={showGroupManager} disabled={groupBusy} aria-controls="roster-group-manager" onClick={()=>{setShowGroupManager(v=>!v);setGroupFeedback({error:false,text:''});}} className="inline-flex items-center gap-1.5 rounded-xl border border-indigo-200 bg-white px-3 py-2 text-xs font-bold text-indigo-700 hover:bg-indigo-100 sm:text-sm"><Plus size={15}/> {showGroupManager?'Thu gọn quản lý':'Thêm lớp / nhóm'}</button>
                    </div>
                    <div className="mt-4 grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-3">
                      {groupOptions.map(group=>{
                        const selected=rosterStages.includes(group);
                        const count=roster.filter(student=>Array.isArray(student.stages)&&student.stages.includes(group)).length;
                        return <label key={group} className={`flex min-w-0 cursor-pointer items-center gap-3 rounded-xl border px-3 py-2.5 transition ${selected?'border-indigo-400 bg-indigo-100 text-indigo-900':'border-slate-200 bg-white text-slate-700 hover:border-indigo-300'}`}>
                          <input type="checkbox" checked={selected} disabled={groupBusy} onChange={e=>{const checked=e.target.checked;setRosterStages(prev=>checked?[...new Set([...prev,group])]:prev.filter(item=>item!==group));}} className="h-4 w-4 shrink-0 accent-indigo-600"/>
                          <span className="min-w-0 flex-1"><span className="block break-words text-sm font-bold">{group}</span><span className="block text-xs font-normal text-slate-500">{count} học sinh</span></span>
                        </label>;
                      })}
                    </div>
                    {groupOptions.length===0&&<p className="mt-3 text-sm text-slate-500">Chưa có nhóm. Thêm nhóm đầu tiên để bắt đầu.</p>}
                    <p className="mt-3 break-words text-xs font-semibold text-indigo-700" aria-live="polite">{rosterStages.length?`Đã chọn ${rosterStages.length} nhóm: ${rosterStages.join(' · ')}`:'Chưa chọn nhóm học tập'}</p>
                    {showGroupManager&&<div id="roster-group-manager" className="mt-4 space-y-3 rounded-xl border border-indigo-100 bg-white p-3 sm:p-4">
                      <div><h5 className="text-sm font-bold text-slate-800">Quản lý lớp / nhóm</h5><p className="mt-1 text-xs text-slate-500">Danh sách dùng chung cho tất cả học sinh và bộ bài.</p></div>
                      <div className="flex flex-col gap-2 sm:flex-row">
                        <input ref={groupInputRef} value={newGroupName} disabled={groupBusy} maxLength={80} aria-label="Tên lớp hoặc nhóm mới" placeholder="Ví dụ: Stage 6, B2, Flyers" onChange={e=>setNewGroupName(e.target.value)} onKeyDown={e=>{if(e.key==='Enter'){e.preventDefault();void addRosterGroup();}}} className="min-w-0 flex-1 rounded-xl border border-slate-300 px-3 py-2.5 text-sm outline-none focus:ring-2 focus:ring-indigo-500"/>
                        <button type="button" disabled={groupBusy||!newGroupName.trim()} onClick={()=>void addRosterGroup()} className="rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-bold text-white hover:bg-indigo-700 disabled:opacity-50">{groupBusy?'Đang xử lý...':'+ Tạo nhóm'}</button>
                      </div>
                      {groupOptions.length>0&&<div className="flex flex-wrap gap-2 border-t border-slate-100 pt-3">{groupOptions.map(group=><span key={group} className="inline-flex max-w-full items-center gap-2 rounded-lg bg-slate-50 px-2.5 py-1.5 text-xs font-semibold text-slate-600"><span className="min-w-0 break-words">{group}</span><button type="button" disabled={groupBusy} aria-label={`Xóa nhóm ${group}`} title="Chỉ xóa nhóm chưa được sử dụng" onClick={()=>void removeRosterGroup(group)} className="shrink-0 rounded p-1 text-slate-400 hover:bg-red-50 hover:text-red-600 disabled:opacity-50"><Trash2 size={14}/></button></span>)}</div>}
                      {groupFeedback.text&&<p role={groupFeedback.error?'alert':'status'} className={`rounded-lg p-2.5 text-xs ${groupFeedback.error?'bg-rose-50 text-rose-700':'bg-emerald-50 text-emerald-700'}`}>{groupFeedback.text}</p>}
                    </div>}
                  </section>
                  <div className="md:col-span-3 flex flex-wrap gap-2">
                    <button
                      type="submit"
                      disabled={groupBusy}
                      className="px-5 py-2.5 bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl text-sm font-bold transition disabled:opacity-50"
                    >
                      {editingRosterCode ? 'Lưu chỉnh sửa' : '+ Thêm học sinh'}
                    </button>

                    {editingRosterCode && (
                      <button
                        type="button"
                        disabled={groupBusy}
                        onClick={() => {
                          setEditingRosterCode('');
                          setRosterCode('');
                          setRosterName('');
                          setRosterClass('');
                          setRosterStages([]);
                        }}
                        className="px-5 py-2.5 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-xl text-sm font-semibold"
                      >
                        Hủy chỉnh sửa
                      </button>
                    )}
                  </div>
                </form>
              </div>

              <div className="rounded-2xl border border-indigo-100 bg-indigo-50/50 p-4 sm:p-5">
                <h3 className="font-black text-indigo-900">🔎 Tìm kiếm học sinh</h3>
                <div className="mt-3 grid gap-3 sm:grid-cols-2">
                  <input type="search" value={rosterSearch} onChange={e=>setRosterSearch(e.target.value)} placeholder="Tên, mã học sinh hoặc lớp..." className="w-full rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm" />
                  <select value={rosterGroupFilter} onChange={e=>setRosterGroupFilter(e.target.value)} className="w-full rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm"><option value="">Tất cả Stage / nhóm</option>{groupOptions.map((g:string)=><option key={g} value={g}>{g}</option>)}</select>
                </div>
                <p className="mt-2 text-xs text-slate-500">Hiển thị {filteredRoster.length} / {roster.length} học sinh</p>
              </div>
              {/* Bảng danh sách học sinh */}
              <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden shadow-sm">
                <div className="p-4 bg-slate-50 border-b border-slate-200 flex justify-between items-center gap-3">
                  <h3 className="font-bold text-slate-800">
                    Danh sách học sinh
                  </h3>
                  <span className="text-sm text-slate-500">
                    Tổng: {roster.length} học sinh
                  </span>
                </div>

                <div className="overflow-x-auto">
                  <table className="w-full text-sm text-left">
                    <thead className="bg-white text-slate-500 border-b border-slate-200">
  <tr>
    <th className="py-3 px-4 text-center w-16">
      Chọn
    </th>

    <th className="py-3 px-4">
      Mã học sinh
    </th>

    <th className="py-3 px-4">
      Họ và tên
    </th>

    <th className="py-3 px-4">
      Lớp
    </th>

    <th className="py-3 px-4">
      Stage / Nhóm
    </th>

    <th className="py-3 px-4 text-center">
      Thao tác
    </th>
  </tr>
</thead>

                    <tbody className="divide-y divide-slate-100">
                      {filteredRoster.length === 0 ? (
                        <tr>
                          <td
                            colSpan={6}
                            className="py-8 text-center text-slate-400"
                          >
                            Chưa có học sinh nào. Hãy thêm học sinh ở biểu mẫu phía trên.
                          </td>
                        </tr>
                      ) : (
                        filteredRoster
                          .slice()
                          .sort((a, b) =>
                            String(a.className || '').localeCompare(
                              String(b.className || '')
                            ) ||
                            String(a.name || '').localeCompare(
                              String(b.name || '')
                            )
                          )
                          .map((student) => (
                          <tr
  key={student.id}
  className="hover:bg-slate-50 transition"
>
  {/* Chọn */}
  <td className="py-3 px-4 text-center align-middle">
    <input
      type="checkbox"
      className="w-4 h-4 accent-indigo-600 cursor-pointer"
      aria-label={`Chọn ${student.name || student.id}`}
    />
  </td>

  {/* Mã học sinh */}
  <td className="py-3 px-4 align-middle">
    <span className="font-semibold text-indigo-700 whitespace-nowrap">
      {student.id}
    </span>
  </td>

  {/* Họ và tên */}
  <td className="py-3 px-4 align-middle">
    <span className="font-medium text-slate-800">
      {student.name}
    </span>
  </td>

  {/* Lớp */}
  <td className="py-3 px-4 align-middle">
    <span className="text-slate-600 whitespace-nowrap">
      {student.className}
    </span>
  </td>

  {/* Stage / Nhóm */}
  <td className="py-3 px-4 align-middle">
    <div className="flex flex-wrap gap-1.5">
      {Array.isArray(student.stages) && student.stages.length > 0 ? (
        student.stages.map((stage) => (
          <span
            key={stage}
            className="inline-flex items-center px-2.5 py-1 rounded-lg bg-indigo-50 text-indigo-700 text-xs font-semibold whitespace-nowrap"
          >
            {stage}
          </span>
        ))
      ) : (
        <span className="text-xs text-slate-400">
          Chưa gán nhóm
        </span>
      )}
    </div>
  </td>

  {/* Thao tác — CHỈ MỘT BỘ */}
  <td className="py-3 px-4 align-middle">
    <div className="flex items-center justify-center gap-2">
      <button
        type="button"
        onClick={() => handleEditRosterStudent(student)}
        className="px-3 py-1.5 bg-indigo-50 text-indigo-700 hover:bg-indigo-100 rounded-lg text-xs font-bold whitespace-nowrap"
      >
        Sửa
      </button>

      <button
        type="button"
        onClick={() => handleDeleteRosterStudent(student.id)}
        className="px-3 py-1.5 bg-red-50 text-red-600 hover:bg-red-100 rounded-lg text-xs font-bold whitespace-nowrap"
      >
        Xóa
      </button>
    </div>
  </td>
</tr>
                          ))
                      )}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
              )}
            </div>
          </div>
      </div>
    )}
  </div>
);
}

function StudentArea({
  db,
  appId,
  studentStages = [],
  groupOptions = [],
  sets,
  vocabTests,
  selectedSetId,
  setSelectedSetId,
  activeSet,
  studentName,
  setStudentName,
  studentCode,
  studentClass,
  isStudentVerified,
  verifyStudentCode, loginCode, setLoginCode, studentLoginBusy, studentLoginError,
  activeStudyMode,
  setActiveStudyMode,
  handleSaveScore,
  latestScoreData
}) {
  const [showStudentProgress, setShowStudentProgress] = useState(false);
  const [showLoginCode, setShowLoginCode] = useState(true);
  const [selectedTestId, setSelectedTestId] = useState('');
  
const [testAnswers, setTestAnswers] = useState({});
const [testSubmitted, setTestSubmitted] = useState(false);
const [testSavingResult,setTestSavingResult]=useState(false);
const testSubmitLock=useRef(false);
const [testScoreData, setTestScoreData] = useState(null);

useEffect(() => {
  const grammarLink = new URLSearchParams(window.location.search).has('grammar');
  if (grammarLink && isStudentVerified) setActiveStudyMode('grammar-practice');
}, [isStudentVerified]);

const selectedTest = vocabTests.find(
  (test) => test.id === selectedTestId
);
const testDraft=useAnswerDraft({db,appId,code:isStudentVerified?studentCode:'',id:activeStudyMode==='assigned-test'&&selectedTest?selectedTest.id:'',mode:'vocab-test',signature:contentSignature(selectedTest?.questions||[]),answers:testAnswers,setAnswers:setTestAnswers,submitted:testSubmitted});

const handleSubmitAssignedTest = async () => {
  if (testSubmitted || testSubmitLock.current || !testDraft.ready) return;
  if (!selectedTest || !activeSet || !isStudentVerified) {
    alert('Vui lòng xác nhận mã học sinh và chọn bài kiểm tra.');
    return;
  }

  const questions = selectedTest.questions || [];
  if (questions.length === 0) {
    alert('Bài kiểm tra chưa có câu hỏi.');
    return;
  }

  const answerDetails = questions.map((question, index) => {
    const studentAnswer = String(testAnswers[index] || '').trim();
    const correctAnswer = String(question.answer || '').trim();
const isCorrect = !!studentAnswer && [correctAnswer,...(Array.isArray(question.acceptedAnswers)?question.acceptedAnswers:[question.acceptedAnswers||''])].flatMap(a=>String(a).split(/[|;]/)).some(answer=>studentAnswer.toLowerCase()===answer.trim().toLowerCase());
    return { questionPrompt: question.prompt || '', studentAnswer, correctAnswer, isCorrect };
  });
  const correctCount = answerDetails.filter(item => item.isCorrect).length;

  const scoreData = {
    answerDetails,
    score: correctCount,
    total: questions.length,
    percentage: Math.round((correctCount / questions.length) * 100),
    testId: selectedTest.id,
    testTitle: selectedTest.title
  };

  testSubmitLock.current=true;setTestSavingResult(true);

  try {
    const resultRef = collection(
      db, 'artifacts', appId, 'public', 'data', 'vocab_test_results'
    );

    const savedResult = await addDoc(resultRef, {
      ...scoreData,
      studentCode: studentCode.trim(),
      studentName: studentName.trim(),
      studentClass: studentClass || '',
      setId: activeSet.id,
      setTitle: activeSet.title,
      date: new Date().toISOString().slice(0, 10),
      createdAt: new Date().toISOString()
    });
    submitCompetition(db, appId, studentCode, 'vocab_test_results', savedResult.id);
    testDraft.clear();setTestScoreData(scoreData);setTestSubmitted(true);requestAnimationFrame(()=>document.getElementById('vm-vocab-test-score')?.scrollIntoView({behavior:'smooth',block:'center'}));
    awardPracticeXP(studentCode, selectedTest.id, 'vocab-test', correctCount, questions.length);
  } catch (error) {
    console.error('Error saving test result:', error);
    alert('Chưa lưu được bài kiểm tra. Câu trả lời vẫn được giữ; hãy thử nộp lại.');
  } finally {testSubmitLock.current=false;setTestSavingResult(false);}
};

  const isSharedLink = new URLSearchParams(window.location.search).has('set');  
  return (
    <div className="space-y-6">
       {isStudentVerified && <ArcadeCompanion studentCode={studentCode} db={db} appId={appId} visible={false} />}
       {isStudentVerified && <CompetitionNotice db={db} appId={appId} studentCode={studentCode}/>}
       {isStudentVerified && activeSet && !['menu','player-world','grammar-practice','smart-grammar','smart-vocab'].includes(activeStudyMode) && <Leaderboard key={activeStudyMode==='assigned-test'?selectedTestId:activeSet.id} db={db} appId={appId} studentCode={studentCode} scopeId={activeStudyMode==='assigned-test'?selectedTestId:activeSet.id} modes={activeStudyMode==='assigned-test'?['vocab-test']:activeStudyMode==='completed'&&vocabModes.includes(latestScoreData?.mode)?[latestScoreData.mode]:vocabModes.includes(activeStudyMode)?[activeStudyMode]:activeStudyMode==='arcade-mini-games'?vocabModes.filter(m=>m.startsWith('arcade-')||['treasure-hunt','word-cafe','nomnom'].includes(m)):vocabModes} title={activeStudyMode==='assigned-test'?(selectedTest?.title||'Vocabulary Test'):activeSet.title}/>}
       {isStudentVerified && activeStudyMode === 'player-world' ? (
  <div className="vm-world-page"><button type="button" className="vm-world-back" onClick={() => setActiveStudyMode('menu')}>← Quay lại trang chủ</button><ArcadePlayerHub db={db} appId={appId} studentCode={studentCode} /></div>
) : isStudentVerified && activeStudyMode === 'grammar-practice' ? (
  <><ArcadeCompanion studentCode={studentCode} visible embedded studentName={studentName} subtitle="Grammar Practice"/><GrammarPractice db={db} appId={appId} studentStages={studentStages} studentCode={studentCode} studentName={studentName} studentClass={studentClass} groupOptions={groupOptions} onOpenMistakes={()=>setActiveStudyMode('smart-grammar')} onBack={() => setActiveStudyMode('menu')} /></>
) : isStudentVerified && activeStudyMode === 'smart-grammar' ? (
  <Suspense fallback={<p>Đang mở bài ôn…</p>}><SmartLearning area="grammar" db={db} appId={appId} studentCode={studentCode} sets={[]} onBack={()=>setActiveStudyMode('grammar-practice')} onOpenGrammar={()=>setActiveStudyMode('grammar-practice')} onOpenVocabulary={()=>{}} /></Suspense>
) : activeStudyMode === 'smart-vocab' && isStudentVerified ? (
  <Suspense fallback={<p>Đang mở bài ôn…</p>}><SmartLearning area="vocabulary" db={db} appId={appId} studentCode={studentCode} sets={sets} onBack={()=>setActiveStudyMode('menu')} onOpenVocabulary={(id)=>{if(id)setSelectedSetId(id);setActiveStudyMode('vocabulary-menu')}} onOpenGrammar={()=>setActiveStudyMode('grammar-practice')}/></Suspense>
) : activeStudyMode === 'menu' || !isStudentVerified ? (
  <>
    {/* STUDENT HOME — ARCADE PHASE 1. Verification and navigation logic remain in App.tsx. */}
    <ArcadeStudentHome
      studentName={studentName}
      studentClass={studentClass}
      isStudentVerified={isStudentVerified}
      onVocabulary={() => { if (!isStudentVerified) { alert('Vui lòng xác nhận mã học sinh trước.'); return; } setActiveStudyMode('vocabulary-menu'); }}
      onGrammar={() => { if (!isStudentVerified) { alert('Vui lòng xác nhận mã học sinh trước.'); return; } setActiveStudyMode('grammar-practice'); }}
      afterPractice={isStudentVerified ? (
        <>
          {isStudentVerified && <button type="button" className="group relative flex w-full items-center gap-3 overflow-hidden rounded-2xl border-2 border-emerald-300 bg-gradient-to-r from-emerald-100 via-teal-50 to-amber-50 px-3 py-3 text-left text-emerald-950 shadow-[0_4px_0_#b4e5cd] transition-colors hover:border-emerald-500 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-emerald-600 sm:gap-4 sm:px-5 sm:py-4" onClick={()=>setActiveStudyMode('smart-vocab')}>
      <span aria-hidden="true" className="relative flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-white/80 bg-white/80 text-2xl shadow-sm sm:h-12 sm:w-12">🧠<span className="absolute -right-1 -top-1 text-sm">✨</span></span>
      <span className="min-w-0 flex-1"><strong className="block text-base font-black leading-tight sm:text-xl">Góc ôn tập thông minh</strong><small className="mt-1 block text-xs font-semibold leading-snug text-emerald-800 sm:text-sm">Daily Mission · Ôn từ & kiếm xu mỗi ngày</small></span>
      <span className="shrink-0 rounded-xl border border-amber-300 bg-amber-100 px-2 py-1.5 text-center text-amber-950 shadow-sm sm:px-3"><small className="block text-[10px] font-bold leading-tight sm:text-xs">Tối đa/ngày</small><strong className="block whitespace-nowrap text-sm font-black leading-snug sm:text-lg">🪙 35 xu</strong></span>
      <ArrowRight aria-hidden="true" className="hidden h-5 w-5 shrink-0 text-emerald-800 sm:block"/>
    </button>}
          {isStudentVerified && <button type="button" className="vm-world-entry" onClick={() => setActiveStudyMode('player-world')}><AvatarIdentity studentCode={studentCode}/><span><strong>Thế giới nhỏ của bạn</strong><small>Tạo nhân vật · Thời trang · My Pet · Pet World</small></span><span aria-hidden="true">Khám phá →</span></button>}
        </>
      ) : null}
      verification={
        <div className="vm-login-layout">
{/* Student verification card */}
    <div className="vm-login-form">
      <div className="mb-4 flex items-center gap-3">
        <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-sky-100 text-sky-700">
          <UserCheck className="h-5 w-5" />
        </div>

        <div>
          <h3 className="font-extrabold text-slate-800">
            Chào mừng bạn!
          </h3>
          <p className="text-xs text-slate-500">
            Đăng nhập bằng mã học sinh để bắt đầu.
          </p>
        </div>
      </div>

      {!isStudentVerified ? (
        <>
          <label htmlFor="vm-student-login-code" className="mb-2 block text-sm font-bold text-slate-700">
            Mã học sinh
          </label>

          <input
            id="vm-student-login-code" type={showLoginCode?"text":"password"}
            placeholder="Nhập mã học sinh của bạn"
            autoComplete="off" autoCapitalize="none" spellCheck={false} maxLength={128}
            value={loginCode}
            onChange={(e) => setLoginCode(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                verifyStudentCode();
              }
            }}
            className="w-full rounded-xl border-2 border-sky-100 bg-white px-4 py-3 text-sm font-semibold text-slate-800 outline-none transition placeholder:font-normal placeholder:text-slate-400 focus:border-sky-400 focus:ring-4 focus:ring-sky-100"
          />

          <button type="button" className="mt-1 text-xs font-semibold text-slate-600 underline" onClick={()=>setShowLoginCode(v=>!v)}>{showLoginCode?"Ẩn mã":"Hiện mã"}</button>
          {studentLoginError&&<p role="alert" className="mt-2 text-sm text-red-700">{studentLoginError}</p>}
          <button
            type="button"
            onClick={verifyStudentCode} disabled={studentLoginBusy}
            className="mt-3 w-full rounded-xl bg-sky-500 px-4 py-3 text-sm font-extrabold text-white shadow-md shadow-sky-200 transition hover:bg-sky-600 active:scale-[0.98]"
          >
            {studentLoginBusy?'Đang đăng nhập…':'Đăng nhập →'}
          </button>


        </>
      ) : (
        <div className="rounded-xl border border-emerald-200 bg-white p-4">
          <div className="flex items-center gap-3">
            <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-emerald-100 text-2xl">
              🎉
            </div>

            <div className="min-w-0 flex-1">
              <p className="break-words font-extrabold text-slate-800">
                {studentName}
              </p>
              <p className="mt-1 text-xs font-medium text-slate-500">
                Mã: {studentCode}
              </p>
              <span className="mt-2 inline-flex rounded-full bg-emerald-100 px-2.5 py-1 text-xs font-bold text-emerald-700">
                ✓ Đã đăng nhập · {studentClass}
              </span>
            </div>
          </div>
        </div>
      )}
    </div>
    <div className="vm-login-art" aria-hidden="true"><div className="vm-login-orbit"><span>🚀</span><i>⭐</i><i>📚</i><i>💎</i></div><h3>Ready for adventure?</h3><p>Học mỗi ngày · Kiếm xu · Mở khóa thế giới của bạn</p></div>
        </div>
      }
    />

  </>
) : (
  /* COMPACT HEADER — WHEN STUDYING */
  <ArcadeCompanion studentCode={isStudentVerified ? studentCode : ''} visible embedded studentName={isStudentVerified ? studentName : 'Bạn nhỏ'} subtitle={`${activeSet?.title || 'Bộ từ vựng'} · ${activeSet?.terms?.length || 0} từ vựng`} />
)}

{isStudentVerified && activeStudyMode === 'vocabulary-menu' && (()=>{
 const reminders=vocabTests.filter(test=>test.reminder?.trim()&&test.enabled!==false&&sets.some(set=>set.id===test.setId&&set.testEnabled!==false));
 if(!reminders.length)return null;
 return <section className="vm-vocab-reminders" aria-label="Thông báo từ giáo viên"><header><span aria-hidden="true">📬</span><div><h3>Thông báo &amp; nhắc nhở</h3><p>Lời nhắn từ giáo viên dành cho bạn</p></div><b>{reminders.length} lời nhắn</b></header><div className="vm-reminder-list">{reminders.map(test=><article key={test.id}><span aria-hidden="true">📝</span><div><strong>{test.title}</strong><p>{test.reminder}</p>{test.dueDate&&<small>📅 Hạn hoàn thành: {new Date(`${test.dueDate}T00:00:00`).toLocaleDateString('vi-VN')}</small>}</div></article>)}</div></section>;
})()}
{!isStudentVerified ? null : showStudentProgress ? (
  <StudentProgress
    studentCode={studentCode}
    db={db}
    appId={appId}
    onBack={() => setShowStudentProgress(false)}
  />
) : !activeSet ? null : activeStudyMode === 'vocabulary-menu' ? (
      /* MODE SELECTION CARDS — ONLY INSIDE VOCABULARY PRACTICE */
       
<div id="vocabulary-study-modes" className="vm-premium-menu space-y-6 animate-fadeIn scroll-mt-6">

  {/* Study dashboard header */}
  <div className="relative overflow-hidden rounded-[2rem] bg-gradient-to-br from-indigo-600 via-violet-600 to-fuchsia-500 p-6 text-white shadow-xl shadow-violet-200/60 sm:p-8">
    <div className="absolute -right-8 -top-10 h-40 w-40 rounded-full bg-white/10" />
    <div className="absolute bottom-0 right-24 h-20 w-20 rounded-full bg-pink-300/20" />

    <div className="relative z-10 flex flex-col justify-between gap-5 sm:flex-row sm:items-center">
      <div className="flex items-start gap-4">
        <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl bg-white/20 text-3xl">
          🚀
        </div>

        <div className="min-w-0">
          <p className="text-xs font-bold uppercase tracking-[0.18em] text-violet-100">
            YOUR LEARNING ADVENTURE
          </p>

          <h2 className="mt-2 break-words text-2xl font-black sm:text-3xl">
            {activeSet.title}
          </h2>

          <p className="mt-2 max-w-2xl text-sm leading-relaxed text-white/90">
            {activeSet.description || 'Chọn cách học yêu thích và bắt đầu chinh phục bộ từ vựng này nhé!'}
          </p>
        </div>
      </div>

      <div className="flex shrink-0 items-center gap-3 self-start rounded-2xl border border-white/20 bg-white/15 px-4 py-3 backdrop-blur-sm sm:self-center">
        <span className="text-3xl">📖</span>
        <div>
          <p className="text-2xl font-black leading-none">
            {activeSet.terms?.length || 0}
          </p>
          <p className="mt-1 text-xs font-semibold text-violet-100">
            từ vựng
          </p>
        </div>
      </div>
    </div>

    {!isStudentVerified && (
      <div className="relative z-10 mt-6 flex items-start gap-3 rounded-2xl border border-amber-200/40 bg-amber-300/15 p-4 text-sm">
        <span className="text-xl">💡</span>
        <div>
          <p className="font-extrabold">Một bước nhỏ trước khi bắt đầu!</p>
          <p className="mt-1 leading-relaxed text-white/90">
            Hãy xác nhận mã học sinh ở phía trên để bắt đầu luyện tập và lưu kết quả của bạn.
          </p>
        </div>
      </div>
    )}
  </div>

  <div className="grid gap-3 rounded-2xl border border-violet-100 bg-white p-4 shadow-sm sm:grid-cols-[minmax(0,1fr)_auto] sm:items-end">
    <label className="block text-sm font-bold text-slate-700">Chọn bộ từ vựng
      <select value={activeSet?.id || ''} disabled={isSharedLink} onChange={(e) => setSelectedSetId(e.target.value)} className="mt-1.5 w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm font-semibold outline-none focus:border-violet-400 sm:min-w-[320px]">
        {sets.map((set) => <option key={set.id} value={set.id}>{set.title} ({set.terms?.length || 0} từ)</option>)}
      </select>
    </label>
    <button type="button" onClick={() => setActiveStudyMode('menu')} className="rounded-xl border border-slate-200 px-4 py-2.5 text-sm font-semibold text-slate-600 hover:bg-slate-50">← Trang chủ</button>
  </div>

  {/* Section heading */}
  <div className="flex flex-wrap items-end justify-between gap-3 px-1">
    <div>
      <p className="text-xs font-bold uppercase tracking-[0.16em] text-violet-500">
        PICK YOUR FAVORITE
      </p>
      <h3 className="mt-1 text-xl font-black text-slate-800 sm:text-2xl">
        Hôm nay mình học gì nhỉ? 🎨
      </h3>
      <p className="mt-1 text-sm text-slate-500">
        Chọn một hoạt động để bắt đầu nhé!
      </p>
    </div>

    <span className="rounded-full bg-violet-100 px-3 py-1.5 text-xs font-bold text-violet-700">
      5 chế độ luyện tập
    </span>
  </div>

{/* Vocabulary tests */}
{activeSet.testEnabled !== false && vocabTests.some(test => test.setId === activeSet.id && test.enabled !== false) && (
  <div className="overflow-hidden rounded-3xl border-2 border-violet-300 bg-gradient-to-br from-violet-100 via-indigo-50 to-amber-50 p-5 shadow-[0_5px_0_#d9cafa] sm:p-6">
    <div className="flex items-start gap-3">
      <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-white text-3xl shadow-md ring-1 ring-violet-200">
        📝
      </div>
      <div className="min-w-0 flex-1">
        <p className="text-xs font-black uppercase tracking-widest text-violet-700">Vocabulary Challenge · 🏆</p><h3 className="text-xl font-black text-violet-950 sm:text-2xl">
          Bài kiểm tra
        </h3>
        <p className="mt-1 text-sm text-slate-600">
          Thử sức với bài kiểm tra, ghi điểm và chinh phục bảng xếp hạng!
        </p>
      </div>
    </div>

    {vocabTests.filter(
      (test) => test.setId === activeSet.id && test.enabled !== false
    ).length === 0 ? (
      <p className="mt-4 rounded-xl bg-white p-3 text-sm text-slate-500">
        Giáo viên chưa tạo đề kiểm tra cho bộ từ vựng này.
      </p>
    ) : (
      <div className="mt-4 space-y-3">
        {vocabTests
          .filter(
            (test) => test.setId === activeSet.id && test.enabled !== false
          )
          .map((test) => (
            <div
              key={test.id}
              className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-violet-200 bg-white p-4 shadow-sm"
            >
              <div>
                <p className="font-bold text-slate-800">{test.title}</p>
                <p className="mt-1 text-xs text-slate-500">
                  {test.questions?.length || 0} câu hỏi
                </p>
              </div>

              <button
                type="button"
                disabled={!isStudentVerified}
                onClick={() => {
                  setTestSubmitted(false);setTestScoreData(null);setTestAnswers({});setSelectedTestId(test.id);
                  setActiveStudyMode('assigned-test');
                }}
                className="rounded-xl bg-violet-700 px-5 py-3 font-extrabold text-white shadow-[0_3px_0_#4c1d95] transition hover:bg-violet-800 disabled:cursor-not-allowed disabled:opacity-50"
              >
                Làm bài →
              </button>
            </div>
          ))}
      </div>
    )}
  </div>
)}

  {/* Learning mode cards */}
  <div className="vm-mode-grid vm-playground-grid grid grid-cols-1 gap-4 sm:grid-cols-2">


    {/* Flashcards */}
    <StudyCard
      title="Thẻ Ghi Nhớ"
      desc="Lật thẻ, khám phá nghĩa và ghi nhớ từ vựng theo cách của bạn."
      icon={<RotateCw className="h-8 w-8 text-violet-600" />}
      color="border-violet-200 bg-gradient-to-br from-violet-50 to-white hover:border-violet-400"
      onClick={() => {
        if (!isStudentVerified) {
          alert('Vui lòng nhập và xác nhận mã học sinh trước.');
          return;
        }
        setActiveStudyMode('flashcards');
      }}
    />

    {/* Quiz */}
    <StudyCard
      title="Trắc Nghiệm Nhanh"
      desc="Chọn đáp án đúng và thử thách khả năng ghi nhớ của mình."
      icon={<CheckCircle className="h-8 w-8 text-emerald-600" />}
      color="border-emerald-200 bg-gradient-to-br from-emerald-50 to-white hover:border-emerald-400"
      onClick={() => {
        if (!isStudentVerified) {
          alert('Vui lòng nhập và xác nhận mã học sinh trước.');
          return;
        }
        setActiveStudyMode('quiz');
      }}
    />

    {/* Matching */}
    <StudyCard
      title="Trò Chơi Nối Từ"
      desc="Tìm đúng cặp từ và nghĩa. Cùng luyện tập thật nhanh nào!"
      icon={<Grid className="h-8 w-8 text-amber-600" />}
      color="border-amber-200 bg-gradient-to-br from-amber-50 to-white hover:border-amber-400"
      onClick={() => {
        if (!isStudentVerified) {
          alert('Vui lòng nhập và xác nhận mã học sinh trước.');
          return;
        }
        setActiveStudyMode('matching');
      }}
    />

    {/* Spelling */}
    <StudyCard
      title="Luyện Gõ Chính Tả"
      desc="Nghe, nhớ và viết đúng từ tiếng Anh. Bạn sẽ tiến bộ mỗi ngày!"
      icon={<Sparkles className="h-8 w-8 text-pink-600" />}
      color="border-pink-200 bg-gradient-to-br from-pink-50 to-white hover:border-pink-400"
      onClick={() => {
        if (!isStudentVerified) {
          alert('Vui lòng nhập và xác nhận mã học sinh trước.');
          return;
        }
        setActiveStudyMode('spelling');
      }}
    />

  </div>
  <button type="button" className="vm-arcade-banner" onClick={() => { if (!isStudentVerified) { alert('Vui lòng xác nhận mã học sinh trước.'); return; } setActiveStudyMode('arcade-mini-games'); }}>
    <div className="vm-arcade-copy"><span className="vm-arcade-kicker">LET’S PLAY!</span><h3>Arcade Mini-games</h3><p>7 trò chơi · Khám phá, học tập và nhận thưởng.</p><span className="vm-arcade-cta">Khám phá Arcade →</span></div>
    <div className="vm-arcade-art" aria-hidden="true"><span className="vm-arcade-controller">🎮</span><span>⭐</span><span>💎</span><span>🏆</span></div>
  </button>

  {/* Student progress entry */}
  <button
    type="button"
    onClick={() => setShowStudentProgress(true)}
    className="group flex w-full items-center gap-4 rounded-2xl border border-sky-200 bg-gradient-to-r from-sky-50 via-white to-cyan-50 p-5 text-left shadow-sm transition hover:-translate-y-0.5 hover:border-sky-300 hover:shadow-md sm:p-6"
  >
    <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl bg-sky-100 text-3xl transition group-hover:scale-105">
      📈
    </div>

    <div className="min-w-0 flex-1">
      <h3 className="font-extrabold text-slate-800">
        Tiến độ học tập của mình
      </h3>
      <p className="mt-1 text-sm leading-relaxed text-slate-500">
        Xem kết quả, lịch sử luyện tập và quá trình tiến bộ của bạn.
      </p>
    </div>

    <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-white text-sky-600 shadow-sm transition group-hover:translate-x-1">
      →
    </div>
  </button>

</div>

      ) : activeStudyMode === 'arcade-mini-games' ? (
        <ArcadeMiniGames key={activeSet.id} activeSet={activeSet} studentCode={studentCode} onBack={() => setActiveStudyMode('vocabulary-menu')} onFinish={handleSaveScore} onOpenLegacy={(mode) => setActiveStudyMode(mode)} />
      ) : activeStudyMode === 'flashcards' ? (
        <LearningExperience db={db} appId={appId} key={`${studentCode}:${activeSet.id}:flashcards`} mode="flashcards" activeSet={activeSet} studentCode={studentCode} speak={speakWord} onFinish={handleSaveScore} onBack={() => setActiveStudyMode('vocabulary-menu')} />
      ) : activeStudyMode === 'quiz' ? (
        <LearningExperience db={db} appId={appId} key={`${studentCode}:${activeSet.id}:quiz`} mode="quiz" activeSet={activeSet} studentCode={studentCode} speak={speakWord} onFinish={handleSaveScore} onBack={() => setActiveStudyMode('vocabulary-menu')} />
      ) : activeStudyMode === 'matching' ? (
        <LearningExperience db={db} appId={appId} key={`${studentCode}:${activeSet.id}:matching`} mode="matching" activeSet={activeSet} studentCode={studentCode} speak={speakWord} onFinish={handleSaveScore} onBack={() => setActiveStudyMode('vocabulary-menu')} />
      ) : activeStudyMode === 'spelling' ? (
        <LearningExperience db={db} appId={appId} key={`${studentCode}:${activeSet.id}:spelling`} mode="spelling" activeSet={activeSet} studentCode={studentCode} speak={speakWord} onFinish={handleSaveScore} onBack={() => setActiveStudyMode('vocabulary-menu')} />
      ) : activeStudyMode === 'treasure-hunt' ? (
        <TreasureHunt
          activeSet={activeSet}
          onBack={() => setActiveStudyMode('vocabulary-menu')}
          onFinish={handleSaveScore}
    onRoundComplete={(score,total,solo)=>{if(solo)awardPracticeXP(studentCode,activeSet.id,'treasure-hunt',score,total);else celebrateCompletion({code:studentCode,mode:'treasure-hunt',coins:0,xp:0,percent:null,rewarded:false});}}
        />
      ) : activeStudyMode === 'word-cafe' ? (
  <WordCafe
    activeSet={activeSet}
    onBack={() => setActiveStudyMode('vocabulary-menu')}
    onFinish={handleSaveScore}
    onRoundComplete={(score,total,solo)=>{if(solo)awardPracticeXP(studentCode,activeSet.id,'word-cafe',score,total);else celebrateCompletion({code:studentCode,mode:'word-cafe',coins:0,xp:0,percent:null,rewarded:false});}}
  />
) : activeStudyMode === 'nomnom' ? (
  <NomNom
    activeSet={activeSet}
    onBack={() => setActiveStudyMode('vocabulary-menu')}
    onFinish={handleSaveScore}
  />
      ) : activeStudyMode === 'assigned-test' ? (
  <div className="space-y-6">
    {selectedTest && !testDraft.ready ? <section className="rounded-2xl border p-5"><p role="status">Đang tải câu trả lời đã lưu…</p><button onClick={()=>{setActiveStudyMode('vocabulary-menu');setSelectedTestId('')}}>← Quay lại</button></section> : selectedTest ? (
      <>
        {testDraft.status==='Không lưu được trên máy'&&<p role="alert">Chưa lưu được bài làm. Hãy thử lại.</p>}
        <div className="overflow-hidden rounded-3xl border border-violet-100 bg-white shadow-sm">
          <div className="flex flex-col gap-4 bg-gradient-to-r from-violet-50 via-white to-sky-50 p-5 sm:flex-row sm:items-center sm:justify-between sm:p-6">
            <div className="flex items-start gap-3">
              <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-violet-100 text-xl">📝</div>
              <div>
                <h2 className="text-xl font-extrabold tracking-tight text-slate-800">{selectedTest.title}</h2>
                <p className="mt-1 text-sm text-slate-500">Làm bài thật tốt nhé! ✨</p>
              </div>
            </div>
            <button
              onClick={() => {
                setActiveStudyMode('vocabulary-menu');
                setSelectedTestId('');
                setTestAnswers({});
                setTestSubmitted(false);
                setTestScoreData(null);
              }}
              className="self-start rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 shadow-sm transition hover:border-violet-200 hover:bg-violet-50 sm:self-auto"
            >
              ← Quay lại
            </button>
          </div>
          <div className="flex flex-wrap items-center gap-2 border-t border-violet-100 px-5 py-3 sm:px-6">
            <span className="rounded-full bg-violet-100 px-3 py-1 text-xs font-bold text-violet-700">📚 {selectedTest.questions?.length || 0} câu hỏi</span>
            <span className="text-xs text-slate-500">Chọn một đáp án phù hợp nhất cho mỗi câu.</span>
          </div>
        </div>

        <div className="vm-test-layout"><TestNavigation prefix="assigned-q-" done={(selectedTest.questions||[]).map((_,i)=>!!String(testAnswers[i]||'').trim())} onSubmit={()=>void handleSubmitAssignedTest()} submitted={testSubmitted} disabled={testSavingResult}/><div className="vm-test-main">{selectedTest.questions?.map((question, index) => (
          <div
            key={index} id={'assigned-q-'+index}
            className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm transition hover:border-violet-200 hover:shadow-md sm:p-6"
          >
            <div className="mb-4 flex items-start gap-3">
              <span className="flex h-8 min-w-8 shrink-0 items-center justify-center rounded-xl bg-violet-100 px-2 text-sm font-extrabold text-violet-700">{index + 1}</span>
              <p className="pt-1 text-base font-bold leading-relaxed text-slate-800 sm:text-lg">
                {question.prompt}
              </p>
            </div>

            {question.type === 'mcq' ? (
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
                {question.options?.map((option, optionIndex) => {
                  const isSelected = testAnswers[index] === option;
                  const optionLetters = ['A', 'B', 'C', 'D'];
                  return (
                    <label
                      key={optionIndex}
                      className={`flex min-h-[58px] cursor-pointer items-center gap-3 rounded-xl border p-3 transition-all ${testSubmitted ? 'cursor-default' : 'hover:-translate-y-0.5 hover:shadow-sm'} ${isSelected ? 'border-violet-400 bg-violet-50 ring-2 ring-violet-100' : 'border-slate-200 bg-slate-50/70 hover:border-violet-200 hover:bg-violet-50/50'} ${testSubmitted && isSelected ? 'border-violet-300 bg-violet-50' : ''}`}
                    >
                      <input
                        type="radio"
                        name={`test-question-${index}`}
                        value={option}
                        checked={isSelected}
                        disabled={testSubmitted||testSavingResult}
                        onChange={() =>
                          setTestAnswers(previous => ({
                            ...previous,
                            [index]: option
                          }))
                        }
                        className="h-4 w-4 shrink-0 accent-violet-600"
                      />
                      <span className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-lg text-xs font-extrabold ${isSelected ? 'bg-violet-600 text-white' : 'bg-white text-slate-500 shadow-sm'}`}>{optionLetters[optionIndex] || optionIndex + 1}</span>
                      <span className="text-sm font-medium leading-snug text-slate-700">{option}</span>
                    </label>
                  );
                })}
              </div>
            ) : (
              <input
                type="text"
                value={testAnswers[index] || ''}
                disabled={testSubmitted||testSavingResult}
                onChange={event =>
                  setTestAnswers(previous => ({
                    ...previous,
                    [index]: event.target.value
                  }))
                }
                placeholder="Nhập câu trả lời của bạn..."
                className="w-full rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 outline-none transition placeholder:text-slate-400 focus:border-violet-400 focus:bg-white focus:ring-4 focus:ring-violet-100 disabled:cursor-not-allowed disabled:opacity-70"
              />
            )}
            {testSubmitted && (() => {
              const studentAnswer = String(testAnswers[index] || '').trim();
              const correctAnswer = String(question.answer || '').trim();
              const isCorrect = !!testScoreData?.answerDetails?.[index]?.isCorrect;
              return (
                <div className={`rounded-lg p-3 text-sm ${isCorrect ? 'bg-emerald-50 text-emerald-800' : 'bg-rose-50 text-rose-800'}`}>
                  <p className="font-semibold">{isCorrect ? '✓ Chính xác' : '✗ Chưa đúng'}</p>
                  <p>Câu trả lời của bạn: {studentAnswer || '(Chưa trả lời)'}</p>
                  {!isCorrect && <p>Đáp án đúng: {correctAnswer}</p>}
                </div>
              );
            })()}
          </div>
        ))}

        {testSubmitted && (
          <div id="vm-vocab-test-score" className="rounded-xl border p-4 text-center">
            <h3 className="text-lg font-bold">Kết quả bài kiểm tra</h3>
            <p>
              Điểm: {testScoreData?.score}/{testScoreData?.total}
            </p>
            <p>
              Tỉ lệ đúng: {testScoreData?.percentage}%
            </p>
          </div>
        )}
      </div></div></>
    ) : (
      <p>Không tìm thấy bài kiểm tra.</p>
    )}
  </div>
    ) : activeStudyMode === 'completed' && latestScoreData ? (
  
  <CompletionScreen
    studentCode={studentCode}
    scoreData={latestScoreData}
    onRestart={() => setActiveStudyMode(String(latestScoreData.mode || '').startsWith('arcade-') ? 'arcade-mini-games' : (latestScoreData.mode || 'menu'))}
    onBack={() => setActiveStudyMode('menu')}
  />
) : null}
    </div>
  );
}

function StudentProgress({ studentCode, db, appId, onBack }) {
  const [records, setRecords] = useState([]);
  const [testRecords, setTestRecords] = useState([]);
  const [showAllTestHistory, setShowAllTestHistory] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    let cancelled = false;

    async function loadProgress() {
      try {
        setLoading(true);
        setError('');

        if (!studentCode?.trim()) {
          setError('Không tìm thấy mã học sinh. Vui lòng xác nhận mã học sinh trước.');
          return;
        }

        const resultsRef = collection(
          db,
          'artifacts',
          appId,
          'public',
          'data',
          'vocab_results'
        );

        const q = query(
          resultsRef,
          where('studentCode', '==', studentCode.trim())
        );

        const testResultsRef = collection(
          db,
          'artifacts',
          appId,
          'public',
          'data',
          'vocab_test_results'
        );
        const testQuery = query(
          testResultsRef,
          where('studentCode', '==', studentCode.trim())
        );

        const [snapshot, testSnapshot] = await Promise.all([
          getDocs(q),
          getDocs(testQuery)
        ]);

        if (!cancelled) {
          setRecords(
            snapshot.docs.map((item) => ({
              id: item.id,
              ...item.data(),
            }))
          );
          setTestRecords(
            testSnapshot.docs.map((item) => ({
              id: item.id,
              ...item.data(),
            })).sort((a, b) =>
              String(b.createdAt || b.date || '').localeCompare(
                String(a.createdAt || a.date || '')
              )
            )
          );
        }
      } catch (err) {
        console.error('Student progress error:', err);
        if (!cancelled) {
          setError(
            'Không tải được tiến độ học tập. Vui lòng kiểm tra quyền đọc dữ liệu Firestore.'
          );
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    }

    loadProgress();

    return () => {
      cancelled = true;
    };
  }, [studentCode, db, appId]);

  const totalAttempts = records.reduce(
    (sum, item) => sum + Number(item.attempts || 0),
    0
  );

  const bestRecord = records.reduce((best, item) => {
    if (!best) return item;
    return Number(item.bestPercentage || 0) >
      Number(best.bestPercentage || 0)
      ? item
      : best;
  }, null);

  const latestRecord = [...records].sort((a, b) =>
    String(b.lastAttemptAt || b.timestamp || '').localeCompare(
      String(a.lastAttemptAt || a.timestamp || '')
    )
  )[0];

const modeStats = ['quiz', 'matching', 'spelling'].map((mode) => {
  const modeRecords = records.filter((item) => item.mode === mode);

  const attempts = modeRecords.reduce(
    (sum, item) => sum + Number(item.attempts || 0),
    0
  );

  const average = modeRecords.length
    ? Math.round(
        modeRecords.reduce(
          (sum, item) => sum + Number(item.lastPercentage || 0),
          0
        ) / modeRecords.length
      )
    : null;

  return { mode, attempts, average, days: modeRecords.length };
});

  const modeLabel = (mode) => {
    const labels = {
      quiz: 'Quiz – Trắc nghiệm',
      matching: 'Matching – Nối từ',
      spelling: 'Spelling – Chính tả',
      flashcards: 'Flashcards – Thẻ ghi nhớ',
    };

    return labels[mode] || mode || 'Khác';
  };

  const sortedRecords = [...records].sort((a, b) =>
    String(b.date || '').localeCompare(String(a.date || ''))
  );

const dailyChartData = Object.values(
  records.reduce((groups, item) => {
    const date = item.date || 'Unknown';

    if (!groups[date]) {
      groups[date] = {
        date,
        total: 0,
        count: 0,
      };
    }

    groups[date].total += Number(item.lastPercentage || 0);
    groups[date].count += 1;

    return groups;
  }, {})
)
  .map((item) => ({
    ...item,
    average: Math.round(item.total / item.count),
  }))
  .filter((item) => item.date !== 'Unknown')
  .sort((a, b) => a.date.localeCompare(b.date))
  .slice(-7);

  return (
    <div className="space-y-6 animate-fadeIn">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-2xl sm:text-3xl font-black text-slate-800">
            Student Progress
          </h2>
          <p className="mt-2 text-slate-500">
            Tiến độ học tập của mã học sinh: {studentCode}
          </p>
        </div>

        <button
          onClick={onBack}
          className="rounded-xl border border-slate-200 bg-white px-5 py-3 font-semibold text-slate-700 hover:bg-slate-50"
        >
          ← Quay lại
        </button>
      </div>

      {!loading && !error && (
        <section className="rounded-2xl border border-violet-100 bg-white p-5 shadow-sm">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
            <div>
              <h3 className="text-lg font-bold text-slate-800">Lịch sử bài kiểm tra</h3>
              <p className="mt-1 text-sm text-slate-500">
                {testRecords.length} lượt làm bài
              </p>
            </div>
          </div>
          {testRecords.length === 0 ? (
            <p className="rounded-xl bg-slate-50 p-4 text-sm text-slate-500">
              Bạn chưa có lịch sử bài kiểm tra.
            </p>
          ) : (
            <div className="space-y-3">
              {(showAllTestHistory ? testRecords : testRecords.slice(0, 3)).map((item) => (
                <div key={item.id} className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 p-4">
                  <div>
                    <p className="font-semibold text-slate-800">{item.testTitle || 'Bài kiểm tra'}</p>
                    <p className="mt-1 text-sm text-slate-500">
                      {item.setTitle || 'Bộ từ vựng'} · {item.date || String(item.createdAt || '').slice(0, 10) || '—'}
                    </p>
                  </div>
                  <p className="whitespace-nowrap font-bold text-indigo-600">
                    {item.score ?? 0}/{item.total ?? 0} · {item.percentage ?? 0}%
                  </p>
                </div>
              ))}
              {testRecords.length > 3 && (
                <button
                  type="button"
                  onClick={() => setShowAllTestHistory((previous) => !previous)}
                  className="w-full rounded-xl bg-violet-50 px-4 py-3 text-sm font-semibold text-violet-700 hover:bg-violet-100"
                >
                  {showAllTestHistory ? 'Thu gọn lịch sử' : `Xem tất cả (${testRecords.length})`}
                </button>
              )}
            </div>
          )}
        </section>
      )}

      {loading ? (
        <div className="rounded-2xl bg-white p-8 text-center text-slate-500 shadow">
          Đang tải tiến độ học tập...
        </div>
      ) : error ? (
        <div className="rounded-2xl border border-rose-200 bg-rose-50 p-5 text-rose-700">
          {error}
        </div>
      ) : (
        <>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <div className="rounded-2xl border border-violet-100 bg-white p-5 shadow-sm">
              <p className="text-sm text-slate-500">Tổng lượt luyện tập</p>
              <p className="mt-2 text-3xl font-black text-violet-600">
                {totalAttempts}
              </p>
            </div>

            <div className="rounded-2xl border border-emerald-100 bg-white p-5 shadow-sm">
              <p className="text-sm text-slate-500">Điểm cao nhất</p>
              <p className="mt-2 text-3xl font-black text-emerald-600">
                {bestRecord
                  ? `${bestRecord.bestPercentage ?? 0}%`
                  : '--'}
              </p>
              {bestRecord && (
                <p className="mt-1 text-xs text-slate-500">
                  {bestRecord.setTitle || 'Bài học'}
                </p>
              )}
            </div>

            <div className="rounded-2xl border border-sky-100 bg-white p-5 shadow-sm">
              <p className="text-sm text-slate-500">Điểm gần nhất</p>
              <p className="mt-2 text-3xl font-black text-sky-600">
                {latestRecord
                  ? `${latestRecord.lastPercentage ?? 0}%`
                  : '--'}
              </p>
              {latestRecord && (
                <p className="mt-1 text-xs text-slate-500">
                  {latestRecord.setTitle || 'Bài học'}
                </p>
              )}
            </div>
          </div>

<div className="space-y-4">
  <h3 className="text-lg font-bold text-slate-800">
    Thống kê theo chế độ
  </h3>

  <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
    {modeStats.map((stat) => (
      <div
        key={stat.mode}
        className="rounded-2xl border border-violet-100 bg-white p-5 shadow-sm"
      >
        <p className="font-bold text-slate-800">
          {modeLabel(stat.mode)}
        </p>

        <div className="mt-4">
          <p className="text-sm text-slate-500">
            Tổng lượt luyện tập
          </p>
          <p className="text-2xl font-black text-violet-600">
            {stat.attempts}
          </p>
        </div>

        <div className="mt-3">
          <p className="text-sm text-slate-500">
            Điểm trung bình theo ngày
          </p>
          <p className="text-xl font-bold text-emerald-600">
            {stat.average === null ? '--' : `${stat.average}%`}
          </p>
          <p className="mt-1 text-xs text-slate-400">
            Dựa trên {stat.days} bản ghi ngày
          </p>
        </div>
      </div>
    ))}
  </div>
</div>

<div className="rounded-2xl border border-sky-100 bg-white p-5 shadow-sm">
  <h3 className="text-lg font-bold text-slate-800">
    Progress Over Time – Tiến bộ theo thời gian
  </h3>

  <p className="mt-1 text-sm text-slate-500">
    Điểm trung bình theo ngày · Tối đa 7 ngày có dữ liệu
  </p>

  {dailyChartData.length === 0 ? (
    <p className="py-10 text-center text-slate-400">
      Chưa có dữ liệu để vẽ biểu đồ.
    </p>
  ) : (
    <div className="mt-6 overflow-x-auto">
      <div className="flex min-w-full items-end gap-4 px-2">
        {dailyChartData.map((item) => (
          <div
            key={item.date}
            className="flex min-w-16 flex-1 flex-col items-center"
          >
            <span className="mb-2 text-sm font-bold text-sky-700">
              {item.average}%
            </span>

            <div className="flex h-40 w-full items-end justify-center rounded-t-lg bg-slate-50">
              <div
                className="w-3/4 rounded-t-lg bg-gradient-to-t from-indigo-600 to-sky-400 transition-all duration-500"
                style={{
                  height: `${Math.max(item.average, 3)}%`,
                }}
                title={`${item.date}: ${item.average}%`}
              />
            </div>

            <span className="mt-2 text-xs text-slate-500">
              {item.date === 'Unknown'
                ? '--'
                : item.date.slice(5).replace('-', '/')}
            </span>
          </div>
        ))}
      </div>
    </div>
  )}
</div>

          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
            <h3 className="mb-4 text-lg font-bold text-slate-800">
              Lịch sử luyện tập
            </h3>

            {sortedRecords.length === 0 ? (
              <p className="py-6 text-center text-slate-500">
                Chưa có kết quả luyện tập nào.
              </p>
            ) : (
              <div className="space-y-3">
                {sortedRecords.map((item) => (
                  <div
                    key={item.id}
                    className="rounded-xl border border-slate-100 bg-slate-50 p-4"
                  >
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div>
                        <p className="font-bold text-slate-800">
                          {item.setTitle || 'Bài học'}
                        </p>
                        <p className="mt-1 text-sm text-slate-500">
                          {modeLabel(item.mode)}
                        </p>
                        <p className="mt-1 text-xs text-slate-400">
                          Ngày: {item.date || '--'} · Số lượt: {item.attempts || 0}
                        </p>
                      </div>

                      <div className="text-right">
                        <p className="font-bold text-violet-700">
                          Gần nhất: {item.lastPercentage ?? 0}%
                        </p>
                        <p className="mt-1 text-sm text-emerald-600">
                          Cao nhất: {item.bestPercentage ?? 0}%
                        </p>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </>
      )}
    </div>
  );
}

function StudyCard({ title, desc, icon, color, onClick }) {
  return (
    <div 
      onClick={onClick}
      className={`vm-mode-card p-6 rounded-2xl border-2 shadow-sm hover:shadow-md transition cursor-pointer flex items-start gap-4 group ${color}`}
    >
      <div className="p-3 bg-slate-50 rounded-2xl group-hover:scale-110 transition-transform">
        {icon}
      </div>
      <div>
        <h3 className="font-bold text-slate-800 text-lg group-hover:text-indigo-600 transition">{title}</h3>
        <p className="text-slate-500 text-xs sm:text-sm mt-1">{desc}</p>
      </div>
    </div>
  );
}
function VocabularyImage({ term, className = '' }) {
  if (!term?.imageUrl) return null;

  return (
    <img
      src={term.imageUrl}
      alt={term.term || 'Vocabulary'}
      className={`object-contain rounded-2xl ${className}`}
      onError={(e) => {
        e.currentTarget.style.display = 'none';
      }}
    />
  );
}
function FlashcardMode({ activeSet, onBack }) {
  const [index, setIndex] = useState(0);
  const [isFlipped, setIsFlipped] = useState(false);

  const progressKey = `vocabmaster_flashcards_progress_${activeSet.id}`;
  const [pendingProgress, setPendingProgress] = useState(null);
  const [progressReady, setProgressReady] = useState(false);
  useEffect(() => {
    setProgressReady(false);
    try {
      const data = JSON.parse(localStorage.getItem(progressKey) || 'null');
      setPendingProgress(data && data.version === 1 ? data : null);
    } catch { setPendingProgress(null); localStorage.removeItem(progressKey); }
    setProgressReady(true);
  }, [progressKey]);
  useEffect(() => {
    if (!progressReady || pendingProgress) return;
    try { localStorage.setItem(progressKey, JSON.stringify({version: 1, index, isFlipped})); } catch { /* storage unavailable */ }
  }, [progressReady, pendingProgress, progressKey, index, isFlipped]);
  const resumeSavedProgress = () => {
    const data = pendingProgress;
    if (!data) return;
    setIndex(data.index);
    setIsFlipped(data.isFlipped);
    setPendingProgress(null);
  };
  const restartSavedProgress = () => {
    localStorage.removeItem(progressKey);
    setPendingProgress(null);
  };
  const terms = activeSet.terms || [];
  const current = terms[index];

  const handleNext = () => {
    setIsFlipped(false);
    setIndex((prev) => (prev + 1) % terms.length);
  };

  const handlePrev = () => {
    setIsFlipped(false);
    setIndex((prev) => (prev - 1 + terms.length) % terms.length);
  };

  if (terms.length === 0) return null;

  if (pendingProgress) return <div className="mx-auto max-w-xl rounded-3xl border border-violet-200 bg-violet-50 p-7"><h2 className="text-xl font-black text-violet-900">📌 Bạn có bài làm đang dở!</h2><p className="mt-2 text-slate-600">Bạn muốn tiếp tục từ phần trước không?</p><div className="mt-5 flex flex-wrap gap-3"><button onClick={resumeSavedProgress} className="rounded-xl bg-violet-600 px-5 py-3 font-bold text-white">▶ Tiếp tục bài đang làm</button><button onClick={restartSavedProgress} className="rounded-xl border bg-white px-5 py-3 font-bold text-violet-700">↻ Làm bài mới</button></div></div>;

  return (
    <div className="max-w-2xl mx-auto px-4 py-5 space-y-6">
      {/* Header */}
      <div className="flex justify-between items-center">
        <button
          onClick={onBack}
          type="button"
          className="flex items-center gap-2 text-sm font-bold text-slate-500 hover:text-indigo-600"
        >
          <ArrowLeft className="w-4 h-4" />
          Quay lại
        </button>

        <span className="px-3 py-1.5 rounded-full bg-indigo-50 text-indigo-600 text-xs font-extrabold">
          THẺ {index + 1}/{terms.length}
        </span>
      </div>

      {/* Flashcard */}
      <div
        onClick={() => {
          setIsFlipped((prev) => !prev);
          playAudioFeedback("flip");
        }}
        className="min-h-80 bg-white rounded-3xl border-2 border-indigo-100 shadow-xl cursor-pointer p-8 flex flex-col justify-between items-center text-center gap-6 transition-all hover:border-indigo-300"
      >
        <div className="w-full flex justify-between items-center text-xs text-slate-400">
          <span>{isFlipped ? "NGHĨA TV" : "TỪ VỰNG"}</span>

          <button
            onClick={(e) => {
              e.stopPropagation();
              speakWord(current.term);
            }}
            type="button"
            className="p-2 hover:bg-indigo-50 rounded-full text-indigo-600"
            title="Nghe phát âm"
          >
            <Volume2 className="w-5 h-5" />
          </button>
        </div>

        <div className="my-auto">

  {!isFlipped ? (
  <div className="flex flex-col items-center gap-5">
    <VocabularyImage
      term={current}
      className="w-40 h-40"
    />

    <h2 className="text-3xl sm:text-4xl font-black text-slate-800 break-words">
      {current.term}
    </h2>
  </div>
) : (
    <div className="space-y-4">
      <h2 className="text-3xl sm:text-4xl font-black text-slate-800 break-words">
        {current.meaning}
      </h2>

      {current.example && (
        <p className="text-sm text-slate-500 italic">
          "{current.example}"
        </p>
      )}
    </div>
  )}
</div>
        
        <p className="text-xs text-slate-400 font-medium">
          Chạm vào thẻ để {isFlipped ? "xem từ vựng" : "xem nghĩa"}
        </p>
      </div>

      {/* Controls */}
      <div className="flex justify-between items-center gap-4">
        <button
          onClick={handlePrev}
          type="button"
          className="flex-1 py-3 bg-white border border-slate-200 rounded-2xl font-bold text-slate-700 hover:bg-slate-50 shadow-sm transition"
        >
          ← Trước
        </button>

        <button
          onClick={handleNext}
          type="button"
          className="flex-1 py-3 bg-indigo-600 text-white rounded-2xl font-bold shadow-lg hover:bg-indigo-700 transition"
        >
          Tiếp theo →
        </button>
      </div>
    </div>
  );
}

function QuizMode({ activeSet, onFinish, onBack }) {
  const terms = activeSet.terms || [];

  // null = chưa chọn kiểu quiz
  // 'meaning' = English → Vietnamese
  // 'term' = Vietnamese → English
  const [quizType, setQuizType] = useState(null);
  const [savedProgress, setSavedProgress] = useState(null);
  const [showResumePrompt, setShowResumePrompt] = useState(false);
  const [questionQueue, setQuestionQueue] = useState(() => [...terms]);
  const [retryQueue, setRetryQueue] = useState([]);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [firstTryScore, setFirstTryScore] = useState(0);
  const [attemptedIds, setAttemptedIds] = useState([]);
  const [selectedOption, setSelectedOption] = useState(null);
  const [isAnswered, setIsAnswered] = useState(false);
  const [options, setOptions] = useState([]);
  const [startTime, setStartTime] = useState(Date.now());

  const quizAutoNextTimer = useRef(null);
  useEffect(() => () => clearTimeout(quizAutoNextTimer.current), []);

  const currentTerm = questionQueue[currentIndex];
  const progressKey = `vocabmaster_quiz_progress_${activeSet.id}`;

  // Tạo 4 đáp án theo kiểu Quiz đã chọn
  useEffect(() => {
    // Khi khôi phục câu đã trả lời, giữ nguyên đáp án và lựa chọn đã lưu.
    if (!currentTerm || !quizType || isAnswered) return;

    let correctAnswer = '';
    let distractors = [];

    if (quizType === 'meaning') {
      // English → Vietnamese
      correctAnswer = currentTerm.meaning || '';

      distractors = terms
        .filter((t) => t.id !== currentTerm.id)
        .map((t) => t.meaning)
        .filter(Boolean)
        .sort(() => Math.random() - 0.5)
        .slice(0, 3);
    } else {
      // Vietnamese → English
      correctAnswer = currentTerm.term || '';

      distractors = terms
        .filter((t) => t.id !== currentTerm.id)
        .map((t) => t.term)
        .filter(Boolean)
        .sort(() => Math.random() - 0.5)
        .slice(0, 3);
    }

    setOptions(
      [correctAnswer, ...distractors].sort(
        () => Math.random() - 0.5
      )
    );

    setSelectedOption(null);
    setIsAnswered(false);
  }, [currentIndex, questionQueue, activeSet, quizType, isAnswered]);

  // Đọc tiến độ đã lưu khi mở Quiz.
  useEffect(() => {
    const saved = localStorage.getItem(progressKey);
    if (!saved) return;

    try {
      const progress = JSON.parse(saved);
      if (
        progress.quizType &&
        Array.isArray(progress.questionQueue) &&
        progress.questionQueue.length > 0 &&
        progress.currentIndex >= 0 &&
        progress.currentIndex < progress.questionQueue.length
      ) {
        setSavedProgress(progress);
        setShowResumePrompt(true);
      } else {
        localStorage.removeItem(progressKey);
      }
    } catch (error) {
      console.error('Cannot load saved progress:', error);
      localStorage.removeItem(progressKey);
    }
  }, [progressKey]);

  // Lưu đầy đủ trạng thái để học sinh có thể tiếp tục đúng câu đang làm.
  useEffect(() => {
    if (!quizType || !currentTerm || showResumePrompt) return;

    const progress = {
      quizType,
      questionQueue,
      retryQueue,
      currentIndex,
      firstTryScore,
      attemptedIds,
      selectedOption,
      isAnswered,
      options,
      startTime,
      timestamp: Date.now(),
    };

    localStorage.setItem(progressKey, JSON.stringify(progress));
  }, [
    quizType,
    questionQueue,
    retryQueue,
    currentIndex,
    firstTryScore,
    attemptedIds,
    selectedOption,
    isAnswered,
    options,
    startTime,
    currentTerm,
    showResumePrompt,
    progressKey,
  ]);
  const handleStartQuiz = (type) => {
    clearTimeout(quizAutoNextTimer.current);
    localStorage.removeItem(progressKey);
    setSavedProgress(null);
    setShowResumePrompt(false);

    setQuizType(type);

    // Reset Quiz
    setQuestionQueue([...terms]);
    setRetryQueue([]);
    setCurrentIndex(0);
    setFirstTryScore(0);
    setAttemptedIds([]);
    setSelectedOption(null);
    setIsAnswered(false);
    setOptions([]);
    setStartTime(Date.now());
  };
const handleSelectOption = (opt) => {
  if (isAnswered || !currentTerm || !quizType) return;

  setSelectedOption(opt);
  setIsAnswered(true);

  const correctAnswer =
    quizType === 'meaning'
      ? currentTerm.meaning
      : currentTerm.term;

  const isCorrect = opt === correctAnswer;
  const hasAttempted = attemptedIds.includes(currentTerm.id);

  if (!hasAttempted) {
    setAttemptedIds((prev) => [...prev, currentTerm.id]);

    if (isCorrect) {
      setFirstTryScore((prev) => prev + 1);
    }
  }

  playAudioFeedback(isCorrect ? 'correct' : 'incorrect');

  // Nếu sai thì lưu từ này để luyện lại sau
  if (!isCorrect) {
    setRetryQueue((prev) => [...prev, currentTerm]);
  }

  // Đúng: tự chuyển sau khi hiển thị phản hồi ngắn. Sai: đợi học sinh bấm Next.
  if (isCorrect) {
    clearTimeout(quizAutoNextTimer.current);
    quizAutoNextTimer.current = setTimeout(() => {
      advanceQuizQuestion();
    }, 1100);
  }
};


const advanceQuizQuestion = () => {
  if (!currentTerm || !quizType) return;
  clearTimeout(quizAutoNextTimer.current);

  // Còn câu trong lượt hiện tại: chuyển sang câu tiếp theo.
  if (currentIndex + 1 < questionQueue.length) {
    setSelectedOption(null);
    setIsAnswered(false);
    setCurrentIndex((prev) => prev + 1);
    return;
  }

  // Hết lượt: đưa các câu trả lời sai vào một lượt luyện lại.
  if (retryQueue.length > 0) {
    setQuestionQueue([...retryQueue]);
    setRetryQueue([]);
    setCurrentIndex(0);
    setSelectedOption(null);
    setIsAnswered(false);
    setOptions([]);
    return;
  }

  // Chỉ tính điểm đúng ngay lần đầu; câu làm lại không cộng điểm lần nữa.
  const finalScore = firstTryScore;

  localStorage.removeItem(progressKey);

  onFinish({
    mode: 'quiz',
    quizType,
    score: finalScore,
    total: terms.length,
    timeSeconds: Math.round(
      (Date.now() - startTime) / 1000
    ),
  });
};
const handleNextQuestion = () => {
  if (!isAnswered) return;
  advanceQuizQuestion();
};

// =========================================================
// RESUME BÀI ĐANG LÀM
// =========================================================
if (showResumePrompt && savedProgress) {
  return (
    <div className="max-w-2xl mx-auto px-4 py-8">
      <div className="rounded-[2rem] border-2 border-violet-100 bg-white p-8 text-center shadow-xl shadow-violet-100/50">

        <div className="text-6xl">📚</div>

        <h2 className="mt-5 text-2xl sm:text-3xl font-black text-slate-800">
          Bạn có bài làm đang dở!
        </h2>

        <p className="mx-auto mt-3 max-w-md text-sm sm:text-base leading-relaxed text-slate-500">
          Bạn đang làm Quiz nhưng chưa hoàn thành.
          Bạn có muốn tiếp tục từ câu trước không?
        </p>

        <div className="mt-7 grid gap-3 sm:grid-cols-2">

          {/* Tiếp tục */}
          <button
            type="button"
            onClick={() => {
              clearTimeout(quizAutoNextTimer.current);
              setQuizType(savedProgress.quizType);
              setQuestionQueue(savedProgress.questionQueue);
              setRetryQueue(savedProgress.retryQueue || []);
              setCurrentIndex(savedProgress.currentIndex || 0);
              setFirstTryScore(savedProgress.firstTryScore || 0);
              setAttemptedIds(savedProgress.attemptedIds || []);
              setSelectedOption(savedProgress.selectedOption || null);
              setIsAnswered(savedProgress.isAnswered || false);
              setOptions(savedProgress.options || []);
              setStartTime(savedProgress.startTime || Date.now());
              setShowResumePrompt(false);
            }}
            className="rounded-2xl bg-gradient-to-r from-violet-600 to-indigo-600 px-5 py-4 font-black text-white shadow-lg shadow-violet-200 transition hover:scale-[1.02]"
          >
            ▶ Tiếp tục bài đang làm
          </button>

          {/* Làm lại */}
          <button
            type="button"
            onClick={() => {
              clearTimeout(quizAutoNextTimer.current);
              localStorage.removeItem(progressKey);

              setSavedProgress(null);
              setShowResumePrompt(false);

              setQuizType(null);
              setQuestionQueue([...terms]);
              setRetryQueue([]);
              setCurrentIndex(0);
              setFirstTryScore(0);
              setAttemptedIds([]);
              setSelectedOption(null);
              setIsAnswered(false);
              setOptions([]);
              setStartTime(Date.now());
              setQuizType(null);
            }}
            className="rounded-2xl border-2 border-slate-200 bg-slate-50 px-5 py-4 font-black text-slate-700 transition hover:bg-slate-100"
          >
            ↻ Làm bài mới
          </button>

        </div>
      </div>
    </div>
  );
}
  // =========================================================
  // SCREEN 1: CHỌN KIỂU QUIZ
  // =========================================================
  if (!quizType) {
    return (
      <div className="max-w-2xl mx-auto px-4 py-8 space-y-6">

        {/* Header */}
        <div className="flex items-center justify-between">
          <button
            onClick={onBack}
            type="button"
            className="flex items-center gap-2 px-3 py-2 rounded-xl text-sm font-bold text-slate-500 hover:bg-rose-50 hover:text-rose-500 transition"
          >
            <ArrowLeft className="w-4 h-4" />
            Quay lại
          </button>
        </div>

        {/* Title */}
        <div className="text-center py-4">
          <div className="text-5xl mb-4">📝</div>

          <h2 className="text-2xl sm:text-3xl font-black text-slate-800">
            Bạn muốn kiểm tra gì?
          </h2>

          <p className="mt-2 text-sm sm:text-base text-slate-500">
            Chọn cách luyện phù hợp với bạn nhé!
          </p>
        </div>

        {/* Quiz choices */}
        <div className="space-y-4">

          {/* English → Vietnamese */}
          <button
            type="button"
            onClick={() => handleStartQuiz('meaning')}
            className="group w-full text-left p-6 rounded-3xl border-2 border-violet-200 bg-gradient-to-br from-violet-50 via-white to-indigo-50 hover:border-violet-400 hover:shadow-lg hover:-translate-y-1 transition-all"
          >
            <div className="flex items-center gap-4">

              <div className="w-16 h-16 shrink-0 rounded-2xl bg-violet-100 flex items-center justify-center text-3xl group-hover:scale-105 transition">
                🇬🇧
              </div>

              <div className="min-w-0 flex-1">
                <p className="text-xs font-black uppercase tracking-wider text-violet-500">
                  English → Vietnamese
                </p>

                <h3 className="mt-1 text-xl font-black text-slate-800">
                  KIỂM TRA NGHĨA
                </h3>

                <p className="mt-1 text-sm text-slate-500">
                  Nhìn từ tiếng Anh và chọn nghĩa tiếng Việt đúng.
                </p>

                <p className="mt-3 text-sm font-bold text-violet-600">
                  huge → rất lớn, khổng lồ
                </p>
              </div>

              <ArrowRight className="w-6 h-6 text-violet-400 shrink-0 group-hover:translate-x-1 transition" />
            </div>
          </button>

          {/* Vietnamese → English */}
          <button
            type="button"
            onClick={() => handleStartQuiz('term')}
            className="group w-full text-left p-6 rounded-3xl border-2 border-sky-200 bg-gradient-to-br from-sky-50 via-white to-cyan-50 hover:border-sky-400 hover:shadow-lg hover:-translate-y-1 transition-all"
          >
            <div className="flex items-center gap-4">

              <div className="w-16 h-16 shrink-0 rounded-2xl bg-sky-100 flex items-center justify-center text-3xl group-hover:scale-105 transition">
                🇻🇳
              </div>

              <div className="min-w-0 flex-1">
                <p className="text-xs font-black uppercase tracking-wider text-sky-500">
                  Vietnamese → English
                </p>

                <h3 className="mt-1 text-xl font-black text-slate-800">
                  KIỂM TRA TỪ
                </h3>

                <p className="mt-1 text-sm text-slate-500">
                  Nhìn nghĩa tiếng Việt và chọn từ tiếng Anh đúng.
                </p>

                <p className="mt-3 text-sm font-bold text-sky-600">
                  rất lớn, khổng lồ → huge
                </p>
              </div>

              <ArrowRight className="w-6 h-6 text-sky-400 shrink-0 group-hover:translate-x-1 transition" />
            </div>
          </button>

        </div>
      </div>
    );
  }

  // Không có từ để làm Quiz
  if (!currentTerm) return null;

  const correctAnswer =
    quizType === 'meaning'
      ? currentTerm.meaning
      : currentTerm.term;

  const progress = Math.round(
    ((currentIndex + 1) / questionQueue.length) * 100
  );

  return (
    <div className="max-w-2xl mx-auto px-4 py-5 space-y-6">

      {/* Progress */}
      <div className="bg-white rounded-3xl border-2 border-indigo-100 p-4 shadow-sm">
        <div className="flex justify-between items-center gap-3 mb-4">

          <button
            onClick={() => {
  if (
    window.confirm(
      'Bạn muốn tạm dừng bài kiểm tra? Tiến độ của bạn sẽ được lưu.'
    )
  ) {
    setQuizType(null);
  }
}}
            type="button"
            className="flex items-center gap-2 px-3 py-2 rounded-xl text-sm font-bold text-slate-500 hover:bg-rose-50 hover:text-rose-500 transition"
          >
            <ArrowLeft className="w-4 h-4" />
Tạm dừng bài
          </button>

          <span className="px-3 py-1.5 rounded-full bg-indigo-50 text-indigo-600 text-xs font-extrabold">
            CÂU {currentIndex + 1}/{questionQueue.length}
          </span>
        </div>

        <div className="h-3 w-full bg-indigo-50 rounded-full overflow-hidden">
          <div
            className="h-full rounded-full bg-gradient-to-r from-violet-500 via-indigo-500 to-sky-400 transition-all duration-500"
            style={{ width: `${progress}%` }}
          />
        </div>

        <p className="mt-2 text-right text-xs font-semibold text-slate-400">
          Cố lên nhé! 🌟
        </p>
      </div>

      {/* Question */}
      <div className="relative overflow-hidden bg-gradient-to-br from-violet-500 via-indigo-500 to-blue-500 p-6 sm:p-8 rounded-[2rem] shadow-lg shadow-indigo-200 text-center text-white">

        <div className="absolute -top-8 -right-6 w-28 h-28 rounded-full bg-white/10" />
        <div className="absolute -bottom-10 -left-6 w-32 h-32 rounded-full bg-white/10" />

        <div className="relative">

          <span className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-white/20 text-xs font-extrabold tracking-wide">
            ✨ {quizType === 'meaning'
              ? 'CHỌN NGHĨA ĐÚNG'
              : 'CHỌN TỪ ĐÚNG'}
          </span>

          {/* =========================================
              KIỂM TRA NGHĨA: English + Example
              ========================================= */}
          {quizType === 'meaning' ? (
            <>
              <h2 className="mt-6 text-3xl sm:text-4xl font-black tracking-tight break-words">
                {currentTerm.term}
              </h2>

              {currentTerm.example && (
                <p className="mt-4 text-base sm:text-lg text-white/90 font-semibold italic leading-relaxed">
                  "{currentTerm.example}"
                </p>
              )}

              <button
                onClick={() => speakWord(currentTerm.term)}
                className="mt-5 inline-flex items-center justify-center gap-2 px-5 py-3 rounded-2xl bg-white text-indigo-600 font-extrabold shadow-md hover:scale-105 transition"
                type="button"
              >
                <Volume2 className="w-5 h-5" />
                Nghe phát âm
              </button>

              <p className="mt-5 text-sm text-white/80 font-medium">
                Chọn nghĩa tiếng Việt chính xác nhé!
              </p>
            </>
          ) : (
            /* =========================================
               KIỂM TRA TỪ: Vietnamese → English
               Không hiện Example
               ========================================= */
            <>
              <p className="mt-6 text-xs font-bold uppercase tracking-wider text-white/70">
                Nghĩa tiếng Việt
              </p>

              <h2 className="mt-2 text-2xl sm:text-3xl font-black tracking-tight break-words">
                {currentTerm.meaning}
              </h2>

              <p className="mt-5 text-sm text-white/80 font-medium">
                Chọn từ tiếng Anh chính xác nhé!
              </p>
            </>
          )}

        </div>
      </div>

      {/* Options */}
      <div className="space-y-3">

        <p className="text-sm font-extrabold text-slate-500 px-1">
          CHỌN MỘT ĐÁP ÁN
        </p>

        {options.map((opt, idx) => {

          const colors = [
            'border-violet-200 hover:border-violet-400 hover:bg-violet-50',
            'border-sky-200 hover:border-sky-400 hover:bg-sky-50',
            'border-amber-200 hover:border-amber-400 hover:bg-amber-50',
            'border-pink-200 hover:border-pink-400 hover:bg-pink-50',
          ];

          let style =
            `bg-white ${colors[idx % colors.length]} text-slate-700`;

          if (isAnswered) {

            if (opt === correctAnswer) {
              style =
                'bg-emerald-500 border-emerald-500 text-white shadow-lg';

            } else if (opt === selectedOption) {
              style =
                'bg-rose-500 border-rose-500 text-white';

            } else {
              style =
                'bg-slate-50 border-slate-100 text-slate-300 opacity-60';
            }
          }

          return (
            <button
              key={`${currentTerm.id}-${idx}-${opt}`}
              type="button"
              onClick={() => handleSelectOption(opt)}
              disabled={isAnswered}
              className={`w-full min-h-[68px] p-4 rounded-2xl border-2 font-bold text-base sm:text-lg text-left transition-all flex justify-between items-center gap-3 ${style}`}
            >
              <span className="flex items-center gap-3">

                <span className="w-9 h-9 shrink-0 rounded-xl bg-black/5 flex items-center justify-center text-sm font-black">
                  {String.fromCharCode(65 + idx)}
                </span>

                <span>{opt}</span>

              </span>

              {isAnswered && opt === correctAnswer && (
                <Check className="w-6 h-6 shrink-0" />
              )}

              {isAnswered &&
                opt === selectedOption &&
                opt !== correctAnswer && (
                  <span className="text-xl font-black">✕</span>
                )}
            </button>
          );
        })}
      </div>

    {/* Feedback */} 
{isAnswered && (
  <div
    className={`p-5 rounded-2xl border-2 text-center ${
      selectedOption === correctAnswer
        ? 'bg-emerald-50 border-emerald-200 text-emerald-700'
        : 'bg-rose-50 border-rose-200 text-rose-700'
    }`}
  >
    <div className="text-3xl mb-2">
      {selectedOption === correctAnswer ? '🎉' : '💪'}
    </div>

    <p className="text-lg font-black">
      {selectedOption === correctAnswer
        ? 'Chính xác! Tuyệt vời!'
        : 'Chưa đúng rồi, hãy ghi nhớ nhé!'}
    </p>

    {selectedOption !== correctAnswer && (
      <p className="mt-2 text-sm font-semibold">
        Đáp án đúng: {correctAnswer}
      </p>
    )}

    <p className="mt-2 text-xs font-medium opacity-75">
      {selectedOption === correctAnswer
        ? 'Bạn đang tiến bộ từng chút một! ⭐'
        : 'Từ này sẽ xuất hiện lại để bạn luyện tập.'}
    </p>
    
    {selectedOption !== correctAnswer && <button
      type="button"
      onClick={handleNextQuestion}
      className="mt-5 w-full rounded-xl bg-indigo-600 px-5 py-3 font-black text-white shadow-md transition hover:bg-indigo-700 active:scale-[0.98]"
    >
      {currentIndex + 1 < questionQueue.length ||
      retryQueue.length > 0
        ? 'Câu tiếp theo →'
        : 'Hoàn thành ✓'}
    </button>}
  </div>
)}
    </div>
  );
}

function MatchingMode({ activeSet, onFinish, onBack }) {
  const terms = activeSet.terms || [];

  const shuffleArray = (array) =>
    [...array].sort(() => Math.random() - 0.5);

  // Toàn bộ các từ chưa được luyện trong session này
  const [initialMatchingData] = useState(() => {
  const shuffled = shuffleArray(terms);

  return {
    round: shuffled.slice(0, 8),
    remaining: shuffled.slice(8)
  };
});

const [remainingTerms, setRemainingTerms] = useState(
  initialMatchingData.remaining
);

const [roundTerms, setRoundTerms] = useState(
  initialMatchingData.round
);

  const [cards, setCards] = useState([]);
  const [selectedFirst, setSelectedFirst] = useState(null);
  const [matchedIds, setMatchedIds] = useState([]);
  const [completedIds, setCompletedIds] = useState([]);
  const [roundNumber, setRoundNumber] = useState(1);
  const [startTime] = useState(Date.now());

  const progressKey = `vocabmaster_matching_progress_${activeSet.id}`;
  const [pendingProgress, setPendingProgress] = useState(null);
  const [progressReady, setProgressReady] = useState(false);
  useEffect(() => {
    setProgressReady(false);
    try {
      const data = JSON.parse(localStorage.getItem(progressKey) || 'null');
      setPendingProgress(data && data.version === 1 ? data : null);
    } catch { setPendingProgress(null); localStorage.removeItem(progressKey); }
    setProgressReady(true);
  }, [progressKey]);
  useEffect(() => {
    if (!progressReady || pendingProgress) return;
    try { localStorage.setItem(progressKey, JSON.stringify({version: 1, remainingTerms, roundTerms, cards, selectedFirst, matchedIds, completedIds, roundNumber})); } catch { /* storage unavailable */ }
  }, [progressReady, pendingProgress, progressKey, remainingTerms, roundTerms, cards, selectedFirst, matchedIds, completedIds, roundNumber]);
  const resumeSavedProgress = () => {
    const data = pendingProgress;
    if (!data) return;
    setRemainingTerms(data.remainingTerms);
    setRoundTerms(data.roundTerms);
    setCards(data.cards);
    setSelectedFirst(data.selectedFirst);
    setMatchedIds(data.matchedIds);
    setCompletedIds(data.completedIds);
    setRoundNumber(data.roundNumber);
    setPendingProgress(null);
  };
  const restartSavedProgress = () => {
    localStorage.removeItem(progressKey);
    setPendingProgress(null);
  };
  // =========================================================
  // TẠO CARDS CHO ROUND HIỆN TẠI
  // =========================================================
  useEffect(() => {
    if (!roundTerms.length || pendingProgress || (cards.length && roundTerms.every(t => cards.some(c => c.termId === t.id)))) return;

    const termCards = roundTerms.map((t) => ({
      id: `term-${t.id}`,
      termId: t.id,
      text: t.term,
      type: 'term'
    }));

    const meaningCards = roundTerms.map((t) => ({
      id: `meaning-${t.id}`,
      termId: t.id,
      text: t.meaning || t.definition,
      type: 'meaning'
    }));

    const shuffledCards = shuffleArray([
      ...termCards,
      ...meaningCards
    ]);

    setCards(shuffledCards);
    setMatchedIds([]);
    setSelectedFirst(null);
  }, [roundTerms, pendingProgress, cards]);

  // =========================================================
  // BẮT ĐẦU ROUND TIẾP THEO
  // =========================================================
  const startNextRound = (newCompletedIds) => {
    if (remainingTerms.length === 0) {
      const timeSeconds = Math.round(
        (Date.now() - startTime) / 1000
      );

      localStorage.removeItem(progressKey);
      onFinish({
        mode: 'matching',
        score: newCompletedIds.length,
        total: terms.length,
        timeSeconds
      });

      return;
    }

    const nextRound = remainingTerms.slice(0, 8);
    const nextRemaining = remainingTerms.slice(8);

    setCompletedIds(newCompletedIds);
    setRemainingTerms(nextRemaining);
    setRoundTerms(nextRound);
    setRoundNumber((prev) => prev + 1);
  };

  // =========================================================
  // CLICK CARD
  // =========================================================
  const handleCardClick = (card) => {
    // Không cho chọn card đã ghép
    if (matchedIds.includes(card.termId)) return;

    // Không cho click chính card đang được chọn
    if (selectedFirst?.id === card.id) return;

    // Chọn card đầu tiên
    if (!selectedFirst) {
      setSelectedFirst(card);
      playAudioFeedback('flip');
      return;
    }

    // =======================================================
    // MATCH ĐÚNG
    // =======================================================
    if (
      selectedFirst.termId === card.termId &&
      selectedFirst.type !== card.type
    ) {
      playAudioFeedback('correct');

      const newMatchedIds = [
        ...matchedIds,
        card.termId
      ];

      setMatchedIds(newMatchedIds);
      setSelectedFirst(null);

      // Kiểm tra round hiện tại đã hoàn thành chưa
      if (newMatchedIds.length === roundTerms.length) {
        const newCompletedIds = [
          ...completedIds,
          ...roundTerms.map((term) => term.id)
        ];

        setTimeout(() => {
          startNextRound(newCompletedIds);
        }, 700);
      }

      return;
    }

    // =======================================================
    // MATCH SAI
    // =======================================================
    playAudioFeedback('incorrect');

    // Chọn card mới làm card đầu tiên
    setSelectedFirst(card);
  };

  // =========================================================
  // EMPTY STATE
  // =========================================================
  if (!terms.length) {
    return (
      <div className="max-w-md mx-auto text-center py-16">
        <div className="text-5xl mb-4">🧩</div>

        <h2 className="text-xl font-black text-slate-800">
          Chưa có từ để luyện
        </h2>

        <button
          onClick={onBack}
          className="mt-6 px-5 py-3 rounded-xl bg-indigo-600 text-white font-bold"
        >
          Quay lại
        </button>
      </div>
    );
  }

  if (!progressReady) return null;
  if (pendingProgress) return <div className="mx-auto max-w-xl rounded-3xl border border-violet-200 bg-violet-50 p-7"><h2 className="text-xl font-black text-violet-900">📌 Bạn có bài làm đang dở!</h2><p className="mt-2 text-slate-600">Bạn muốn tiếp tục từ phần trước không?</p><div className="mt-5 flex flex-wrap gap-3"><button onClick={resumeSavedProgress} className="rounded-xl bg-violet-600 px-5 py-3 font-bold text-white">▶ Tiếp tục bài đang làm</button><button onClick={restartSavedProgress} className="rounded-xl border bg-white px-5 py-3 font-bold text-violet-700">↻ Làm bài mới</button></div></div>;

  const totalCompleted = completedIds.length + matchedIds.length;

  const totalTerms = terms.length;

  const progress = Math.round(
    (totalCompleted / totalTerms) * 100
  );

  return (
    <div className="max-w-3xl mx-auto space-y-6">

      {/* =====================================================
          HEADER
          ===================================================== */}
      <div className="flex flex-wrap justify-between items-center gap-3">

        <button
          onClick={onBack}
          className="flex items-center gap-1 text-sm font-semibold text-slate-500 hover:text-slate-800"
        >
          <ArrowLeft className="w-4 h-4" />
          Bỏ cuộc
        </button>

        <div className="text-right">

          <p className="text-xs font-bold text-slate-400">
            VÒNG {roundNumber}
          </p>

          <p className="text-sm font-black text-slate-600">
            Đã ghép: {totalCompleted} / {totalTerms}
          </p>

        </div>
      </div>

      {/* =====================================================
          PROGRESS BAR
          ===================================================== */}
      <div className="bg-white rounded-2xl border border-slate-200 p-4 shadow-sm">

        <div className="flex justify-between items-center mb-2">

          <span className="text-xs font-bold text-slate-500">
            Tiến độ
          </span>

          <span className="text-xs font-black text-indigo-600">
            {progress}%
          </span>

        </div>

        <div className="h-3 bg-slate-100 rounded-full overflow-hidden">

          <div
            className="h-full bg-gradient-to-r from-violet-500 via-indigo-500 to-sky-400 rounded-full transition-all duration-500"
            style={{
              width: `${progress}%`
            }}
          />

        </div>

      </div>

      {/* =====================================================
          ROUND INFO
          ===================================================== */}
      <div className="text-center">

        <div className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-indigo-50 text-indigo-600 text-xs font-black">
          🧩 GHÉP {roundTerms.length} CẶP
        </div>

        <p className="mt-2 text-sm text-slate-400">
          Tìm đúng cặp từ và nghĩa nhé!
        </p>

      </div>

      {/* =====================================================
          MATCHING GRID
          ===================================================== */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">

        {cards.map((card) => {

          const isMatched =
            matchedIds.includes(card.termId);

          const isSelected =
            selectedFirst?.id === card.id;

          if (isMatched) {
            return (
              <div
                key={card.id}
                className="h-24 bg-slate-100 rounded-2xl border border-slate-200 opacity-20 flex items-center justify-center p-2 text-center"
              >
                <Check className="w-6 h-6 text-emerald-500" />
              </div>
            );
          }



  return (
            <button
              key={card.id}
              onClick={() => handleCardClick(card)}
              className={`h-24 p-3 rounded-2xl border-2 font-bold text-xs sm:text-sm shadow-sm transition flex items-center justify-center text-center ${
                isSelected
                  ? 'bg-indigo-600 border-indigo-600 text-white scale-105 shadow-md'
                  : 'bg-white border-slate-200 hover:border-indigo-300 text-slate-800'
              }`}
            >
              {card.text}
            </button>
          );
        })}

      </div>

      {/* =====================================================
          ROUND STATUS
          ===================================================== */}
      <div className="text-center text-xs text-slate-400 font-medium">

        {remainingTerms.length > 0 ? (
          <>
            Còn {remainingTerms.length} từ ở các vòng tiếp theo.
          </>
        ) : (
          <>
            Đây là vòng cuối cùng! 🎉
          </>
        )}

      </div>

    </div>
  );
}

function SpellingMode({ activeSet, onFinish, onBack }) {
  const terms = activeSet.terms || [];

  const [questionQueue, setQuestionQueue] = useState(() => [...terms]);
  const [retryQueue, setRetryQueue] = useState([]);
  const [index, setIndex] = useState(0);
  const [input, setInput] = useState('');
  const [score, setScore] = useState(0);
  const [attemptedIds, setAttemptedIds] = useState([]);
  const [feedback, setFeedback] = useState(null);
  const [isRetryRound, setIsRetryRound] = useState(false);
  const [startTime] = useState(Date.now());
  const spellingAutoNextTimer = useRef(null);
  useEffect(() => () => clearTimeout(spellingAutoNextTimer.current), []);
  const progressKey = `vocabmaster_spelling_progress_${activeSet.id}`;
  const [pendingProgress, setPendingProgress] = useState(null);
  const [progressReady, setProgressReady] = useState(false);
  useEffect(() => {
    setProgressReady(false);
    try {
      const data = JSON.parse(localStorage.getItem(progressKey) || 'null');
      setPendingProgress(data && data.version === 1 ? data : null);
    } catch { setPendingProgress(null); localStorage.removeItem(progressKey); }
    setProgressReady(true);
  }, [progressKey]);
  useEffect(() => {
    if (!progressReady || pendingProgress) return;
    try { localStorage.setItem(progressKey, JSON.stringify({version: 1, questionQueue, retryQueue, index, input, score, attemptedIds, feedback, isRetryRound})); } catch { /* storage unavailable */ }
  }, [progressReady, pendingProgress, progressKey, questionQueue, retryQueue, index, input, score, attemptedIds, feedback, isRetryRound]);
  const resumeSavedProgress = () => {
    const data = pendingProgress;
    if (!data) return;
    setQuestionQueue(data.questionQueue);
    setRetryQueue(data.retryQueue);
    setIndex(data.index);
    setInput(data.input);
    setScore(data.score);
    setAttemptedIds(data.attemptedIds);
    setFeedback(data.feedback);
    setIsRetryRound(data.isRetryRound);
    setPendingProgress(null);
  };
  const restartSavedProgress = () => {
    localStorage.removeItem(progressKey);
    setPendingProgress(null);
  };
  const currentTerm = questionQueue[index];

  useEffect(() => {
    if (currentTerm) {
      speakWord(currentTerm.term);
    }
  }, [index, questionQueue]);

  const advanceSpelling = (wasCorrect) => {
    clearTimeout(spellingAutoNextTimer.current);
    const nextRetryQueue = wasCorrect
      ? [...retryQueue]
      : [...retryQueue, currentTerm];

    setFeedback(null);
    setInput('');

    if (index + 1 < questionQueue.length) {
      setRetryQueue(nextRetryQueue);
      setIndex(prev => prev + 1);
      return;
    }

    if (nextRetryQueue.length > 0) {
      setQuestionQueue(nextRetryQueue);
      setRetryQueue([]);
      setIndex(0);
      setIsRetryRound(true);
      return;
    }

    localStorage.removeItem(progressKey);
    onFinish({
      mode: 'spelling',
      score,
      total: terms.length,
      timeSeconds: Math.round((Date.now() - startTime) / 1000),
    });
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!input.trim() || feedback || !currentTerm) return;

    const isCorrect = input.trim().toLowerCase() ===
      currentTerm.term.trim().toLowerCase();
    const termKey = currentTerm.id ?? currentTerm.term;
    const hasAttempted = attemptedIds.includes(termKey);

    if (!hasAttempted) setAttemptedIds(prev => [...prev, termKey]);

    if (isCorrect) {
      playAudioFeedback('correct');
      setFeedback('correct');
      if (!hasAttempted) setScore(prev => prev + 1);
      spellingAutoNextTimer.current = setTimeout(() => {
        // score trong closure chưa bao gồm điểm của câu vừa đúng.
        // Trường hợp kết thúc, cộng điểm trước khi ghi kết quả.
        const nextRetryQueue = [...retryQueue];
        setFeedback(null);
        setInput('');
        if (index + 1 < questionQueue.length) {
          setIndex(prev => prev + 1);
        } else if (nextRetryQueue.length > 0) {
          setQuestionQueue(nextRetryQueue);
          setRetryQueue([]);
          setIndex(0);
          setIsRetryRound(true);
        } else {
          localStorage.removeItem(progressKey);
          onFinish({
            mode: 'spelling',
            score: score + (!hasAttempted ? 1 : 0),
            total: terms.length,
            timeSeconds: Math.round((Date.now() - startTime) / 1000),
          });
        }
      }, 1100);
    } else {
      playAudioFeedback('incorrect');
      setFeedback('incorrect');
      // Không tự chuyển câu: học sinh đọc đáp án đúng rồi bấm Next.
    }
  };

  if (!currentTerm) return null;

  if (pendingProgress) return <div className="mx-auto max-w-xl rounded-3xl border border-violet-200 bg-violet-50 p-7"><h2 className="text-xl font-black text-violet-900">📌 Bạn có bài làm đang dở!</h2><p className="mt-2 text-slate-600">Bạn muốn tiếp tục từ phần trước không?</p><div className="mt-5 flex flex-wrap gap-3"><button onClick={resumeSavedProgress} className="rounded-xl bg-violet-600 px-5 py-3 font-bold text-white">▶ Tiếp tục bài đang làm</button><button onClick={restartSavedProgress} className="rounded-xl border bg-white px-5 py-3 font-bold text-violet-700">↻ Làm bài mới</button></div></div>;

  return (
    <div className="max-w-md mx-auto space-y-6">
      <div className="flex justify-between items-center">
        <button
          onClick={onBack}
          className="flex items-center gap-1 text-sm font-semibold text-slate-500 hover:text-slate-800"
        >
          <ArrowLeft className="w-4 h-4" /> Bỏ cuộc
        </button>

        <span className="text-xs font-bold text-slate-500">
          {index + 1} / {questionQueue.length}
        </span>
      </div>

      {isRetryRound && (
        <div className="p-3 bg-amber-100 text-amber-800 rounded-xl text-center text-sm font-bold">
          🔁 Luyện lại những từ viết sai
        </div>
      )}

      <div className="bg-white p-8 rounded-3xl border border-slate-200 shadow-md text-center space-y-4">
  <button
    onClick={() => speakWord(currentTerm.term)}
    className="p-4 bg-indigo-50 text-indigo-600 rounded-full hover:bg-indigo-100 transition inline-flex"
  >
    <Volume2 className="w-8 h-8" />
  </button>

  <VocabularyImage
    term={currentTerm}
    className="w-40 h-40 mx-auto"
  />

  <div className="space-y-2">
  <p className="text-xs text-slate-400 uppercase font-bold">
    Nghĩa của từ:
  </p>

  {currentTerm.meaning && (
    <p className="text-xl font-extrabold text-slate-800">
      {currentTerm.meaning}
    </p>
  )}

  {currentTerm.definition && (
    <p className="text-sm text-slate-500">
      {currentTerm.definition}
    </p>
  )}
</div>
</div>

      <form onSubmit={handleSubmit} className="space-y-3">
        <input
          type="text"
          autoFocus
          placeholder="Gõ từ Tiếng Anh tương ứng..."
          value={input}
          onChange={(e) => setInput(e.target.value)}
          disabled={!!feedback}
          className="w-full p-4 rounded-2xl border-2 border-slate-300 focus:border-indigo-500 text-center text-xl font-bold outline-none transition"
        />

        {feedback === 'correct' && (
          <div className="p-3 bg-emerald-100 text-emerald-800 font-bold rounded-xl text-center text-sm">
            ✓ Chính xác! Rất tốt.
          </div>
        )}

        {feedback === 'incorrect' && (
          <div className="p-3 bg-rose-100 text-rose-800 font-bold rounded-xl text-center text-sm">
            ✗ Sai rồi! Đáp án đúng:{' '}
            <span className="underline">{currentTerm.term}</span>
            <p className="mt-1 text-xs font-medium">
              Từ này sẽ xuất hiện lại để bạn luyện tập.
            </p>
          </div>
        )}

        {!feedback && <button
          type="submit"
          disabled={!input.trim()}
          className="w-full py-3.5 bg-indigo-600 hover:bg-indigo-700 disabled:opacity-50 text-white rounded-2xl font-bold transition shadow-md"
        >
          Kiểm Tra
        </button>}

        {feedback === 'incorrect' && (
          <button
            type="button"
            onClick={() => advanceSpelling(false)}
            className="w-full py-3.5 bg-indigo-600 hover:bg-indigo-700 text-white rounded-2xl font-bold transition shadow-md"
          >
            {index + 1 < questionQueue.length || retryQueue.length > 0
              ? 'Câu tiếp theo →' : 'Luyện lại từ sai →'}
          </button>
        )}
      </form>
    </div>
  );
}

function CompletionScreen({ studentCode, scoreData, onRestart, onBack }) {
    return (
    <div className="max-w-md mx-auto bg-white p-8 rounded-3xl border border-slate-200 shadow-xl text-center space-y-6 animate-fadeIn relative">
      <div className="vm-result-avatar"><AvatarIdentity studentCode={studentCode}/><span aria-hidden="true">🏆 ✨</span></div>

      <div>
        <h2 className="text-2xl font-black text-slate-800">Hoàn Thành Bài Học!</h2>
        <p className="text-slate-500 text-xs mt-1">Bạn đã hoàn thành hoạt động.</p>
      </div>

      {String(scoreData.mode || '').toLowerCase().includes('runner') && Number(scoreData.total) > 0 && (
        <div className="rounded-2xl bg-amber-50 border border-amber-200 p-5" role="status">
          <div className="text-4xl">{Number(scoreData.score) === Number(scoreData.total) ? '🥇' : Number(scoreData.score) === Number(scoreData.total)-1 ? '🥈' : Number(scoreData.score) === Number(scoreData.total)-2 ? '🥉' : '🏁'}</div>
          <div className="text-2xl font-black text-amber-800">TOP {1 + Math.max(0, Number(scoreData.total)-Number(scoreData.score))}</div>
          <p className="text-sm text-amber-700">Bạn đã vượt qua {Number(scoreData.score)} đối thủ trong cuộc đua!</p>
        </div>
      )}
      <div className="grid grid-cols-2 gap-3 bg-slate-50 p-4 rounded-2xl border border-slate-100">
        <div>
          <span className="text-xs text-slate-400 font-medium">Điểm số</span>
          <p className="text-2xl font-black text-indigo-600">{scoreData.score} / {scoreData.total}</p>
        </div>
        <div>
          <span className="text-xs text-slate-400 font-medium">Thời gian</span>
          <p className="text-2xl font-black text-slate-700">{Number.isFinite(Number(scoreData.timeSeconds)) ? `${Math.round(Number(scoreData.timeSeconds))}s` : '—'}</p>
        </div>
      </div>

      <div className="space-y-3">
  <button
    type="button"
    onClick={onRestart}
    className="w-full py-3.5 bg-indigo-600 hover:bg-indigo-700 text-white font-bold rounded-2xl shadow-lg transition flex items-center justify-center gap-2"
  >
    <RefreshCw className="w-4 h-4" />
    Làm Lại Bài
  </button>

  <button
    type="button"
    onClick={onBack}
    className="w-full py-3.5 bg-white hover:bg-slate-50 text-slate-600 font-bold rounded-2xl border-2 border-slate-200 transition flex items-center justify-center gap-2"
  >
    <ArrowLeft className="w-4 h-4" />
    Quay Về Menu
  </button>
</div>
    </div>
  );
}