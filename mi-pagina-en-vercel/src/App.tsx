import React, { useState, useEffect, useMemo, useCallback, useRef } from 'react';

// --- BASE DE DATOS (CONSTANTES) ---
const partDatabaseRaw = {
    "GAI01-0940A-P1": 350, "GAI01-1049A-P1": 350, "GAI01-1184A-P1": 350, "GAI01-1185A-P1": 350, "GAI01-1193A-P1": 350,
    "GAI01-1024A-P1": 340, "GAI01-1042A-P1": 340, "GAI01-1181A-P1": 340, "GAI01-1188A-P1": 340, "GAI01-1183A-P1": 340,
    "GAI01-1209A-P1": 340, "GAI01-1210A-P1": 340, "GAI01-1221A-P1": 340, "GAI01-1190A-P1": 340, "GAI01-0799A-P1": 340,
    "GAI01-0970A-P1": 330, "GAI01-0960A-P1": 290, "GAI01-0962A-P1": 290, "GAI01-1044A-P1": 290, "GAI01-1195A-P1": 290,
    "GAI01-1212A-P1": 290, "GAI01-1189A-P1": 290, "GAI01-1215A-P1": 290, "GAI01-0968A-P1": 280, "GAI01-0966A-P1": 280,
    "GAI01-1046A-P1": 280, "GAI01-0963A-P1": 270, "GAI01-0965A-P1": 270, "GAI01-1045A-P1": 270, "GAI01-1194A-P1": 270,
    "GAI01-1220A-P1": 270, "GAI01-1087A-P1": 250, "GAI01-1089A-P1": 250, "GAI01-1090A-P1": 250, "GAI01-1168A-P1": 250,
    "GAI01-1198A-P1": 250, "GAI01-1102A-P1": 290, "GAI01-1103A-P1": 290, "GAI01-1104A-P1": 290, "GAI01-1208A-P1": 290,
    "GAI01-1099A-P1": 250, "GAI01-1148A-P1": 220, "GAI01-1135A-P1": 220, "GAD01-0241A-P1": 400, "GAD01-0243A-P1": 400,
    "GAD01-0238A-P1": 400, "GAD01-0239A-P1": 400, "GAD01-0178A-P1": 400, "GAD01-0179A-P1": 400, "GAD01-0236A-P1": 600,
    "GAD01-0237A-P1": 600, "GAD01-0266A-P1": 600, "GAD01-0265A-P1": 600, "GBQ01-0346C-P1": 300, "GBQ1-0506A-P1": 300,
    "GAI01-1217A-P1": 350, "GAI01-1216A-P1": 350, "GAI01-0800A-P1": 350
};

const partDatabase = Object.keys(partDatabaseRaw).map(model => {
    const uph = partDatabaseRaw[model];
    const aliases = [];
    const parts = model.split('-');
    if (parts.length > 1) {
        const aliasCandidate = parts[1];
        aliases.push(aliasCandidate);
        const numericAlias = aliasCandidate.replace(/[A-Z]$/i, '');
        if (numericAlias !== aliasCandidate) {
            aliases.push(numericAlias);
        }
    }
    return { model, uph, aliases };
});

// --- FUNCIONES DE CREACIÓN DE DATOS ---
const createNewModel = () => ({
    partNo: '', uph: '', plan: '',
    results: Array(13).fill(''),
    idleTimes: Array(13).fill(''),
    ngInProcess: Array(13).fill(''),
    comments: '',
});

const createNewLine = (lineNumber) => ({
    id: `line-${lineNumber}`,
    number: lineNumber,
    people: '20',
    models: [createNewModel()],
});

// --- COMPONENTE PRINCIPAL ---
export default function App() {
    const [lines, setLines] = useState([]);
    const [selectedLineId, setSelectedLineId] = useState('');
    const [overtimeVisibility, setOvertimeVisibility] = useState({ group1: true, group2: true });
    const [dateHeader, setDateHeader] = useState('');
    const [saveStatus, setSaveStatus] = useState('idle'); // idle, saving, saved
    const [isModalOpen, setIsModalOpen] = useState(false);
    const [previewImageSrc, setPreviewImageSrc] = useState('');
    const [isExporting, setIsExporting] = useState(false);

    const mainTableRef = useRef(null);
    const ot1HeaderRef = useRef(null);
    const ot2HeaderRef = useRef(null);
    const toggleOt1BtnRef = useRef(null);
    const toggleOt2BtnRef = useRef(null);

    // --- INICIALIZACIÓN Y CARGA DE DATOS ---
    useEffect(() => {
        // Cargar html2canvas
        const script = document.createElement('script');
        script.src = "https://cdnjs.cloudflare.com/ajax/libs/html2canvas/1.4.1/html2canvas.min.js";
        script.async = true;
        document.body.appendChild(script);

        // Establecer la fecha
        const d = new Date();
        setDateHeader(`Date: ${String(d.getMonth() + 1).padStart(2, '0')}/${String(d.getDate()).padStart(2, '0')}/${d.getFullYear()}`);

        // Cargar datos de localStorage
        try {
            const savedData = localStorage.getItem('bmAssemblyData');
            if (savedData) {
                const parsedData = JSON.parse(savedData);
                const validatedLines = parsedData.map((line, index) => {
                     const lineNumber = line.number || (line.id ? parseInt(line.id.split('-')[1]) : 0) || (index + 1);
                     return {
                         ...createNewLine(lineNumber),
                         ...line,
                         number: lineNumber,
                         id: `line-${lineNumber}`,
                         models: (line.models || []).map(model => ({
                             ...createNewModel(),
                             ...model
                         }))
                     };
                });
                setLines(validatedLines);
                if (validatedLines.length > 0) {
                    setSelectedLineId(validatedLines[0].id);
                }
            } else {
                const initialLines = [createNewLine(1)];
                setLines(initialLines);
                setSelectedLineId(initialLines[0].id);
            }
        } catch (error) {
            console.error("Error loading data from localStorage", error);
            const initialLines = [createNewLine(1)];
            setLines(initialLines);
            setSelectedLineId(initialLines[0].id);
        }
        
        return () => {
             document.body.removeChild(script);
        };
    }, []);

    // --- LÓGICA DE CÁLCULO Y FORMATO ---
    const calculateSum = useCallback((arr) => arr.reduce((acc, val) => acc + (parseFloat(val) || 0), 0), []);
    
    const getOvertimeClass = useCallback((index) => {
        if (index === 0) return 'ot-col-1';
        if (index === 11 || index === 12) return 'ot-col-2';
        return '';
    }, []);

    const footerData = useMemo(() => {
        const grandTotals = { hourly: Array(13).fill(0), prodResult: 0, totalPlan: 0 };
        lines.forEach(line => {
            line.models.forEach(model => {
                model.results.forEach((r, i) => grandTotals.hourly[i] += parseFloat(r) || 0);
                grandTotals.totalPlan += parseFloat(model.plan) || 0;
            });
        });
        grandTotals.prodResult = calculateSum(grandTotals.hourly);

        const hourlyTarget = Array(13).fill(0);
        for (let i = 0; i < 13; i++) {
            let hourlySum = 0;
            lines.forEach(line => {
                const uphs = line.models.map(m => parseFloat(m.uph)).filter(u => u > 0);
                let lineTarget = 0;
                if (uphs.length > 0) {
                    lineTarget = calculateSum(uphs) / uphs.length;
                }
                if (line.number === 2) {
                    if (i === 5) lineTarget *= (4 / 6);
                    else if (i === 6) lineTarget *= (5 / 6);
                }
                if ((line.number === 1 || line.number === 3) && i === 6) {
                    lineTarget *= (1 / 2);
                }
                hourlySum += lineTarget;
            });
            hourlyTarget[i] = hourlySum;
        }
        
        const generalRuleHours = [2, 3, 9];
        generalRuleHours.forEach(hourIndex => {
            if (hourlyTarget[hourIndex] > 0) {
                hourlyTarget[hourIndex] *= (5 / 6);
            }
        });

        for (let i = 0; i < 13; i++) {
            if (grandTotals.hourly[i] > 0) {
                hourlyTarget[i] = Math.round(hourlyTarget[i]);
            } else {
                hourlyTarget[i] = '';
            }
        }

        const rateTotals = hourlyTarget.map((target, i) => {
            const result = grandTotals.hourly[i];
            if (target > 0 && result > 0) {
                const percentage = Math.round((result / target) * 100);
                let colorClass = '';
                if (percentage >= 90) colorClass = 'rate-good';
                else if (percentage >= 80) colorClass = 'rate-ok';
                else colorClass = 'rate-bad';
                return { text: `${percentage}%`, value: percentage, colorClass };
            }
            return { text: '', value: null, colorClass: '' };
        });

        return { grandTotals, hourlyTarget, rateTotals };
    }, [lines, calculateSum]);

    // --- MANEJADORES DE EVENTOS ---
    const handleFocus = useCallback((e) => {
        const element = e.target;
        setTimeout(() => {
            const range = document.createRange();
            const selection = window.getSelection();
            const textNode = element.firstChild;

            if (textNode && textNode.nodeType === Node.TEXT_NODE) {
                const middle = Math.floor(textNode.textContent.length / 2);
                const offset = Math.min(middle, textNode.textContent.length);
                range.setStart(textNode, offset);
                range.collapse(true);
            } else {
                range.selectNodeContents(element);
                range.collapse(true);
            }
            
            if (selection) {
                selection.removeAllRanges();
                selection.addRange(range);
            }
        }, 0);
    }, []);

    const handleKeyDown = (e) => {
        const { key, shiftKey } = e;
        const currentCell = e.target;

        if (currentCell.classList.contains('comments-cell') && key === 'Enter' && shiftKey) {
            return;
        }

        const navigationKeys = ['Enter', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'];
        if (!navigationKeys.includes(key)) {
            return;
        }

        e.preventDefault();

        const allEditableCells = Array.from(mainTableRef.current.querySelectorAll('td[contenteditable="true"]'));
        const currentIndex = allEditableCells.indexOf(currentCell);
        let nextCell;

        if (key === 'ArrowRight' || key === 'Enter') {
            if (currentIndex < allEditableCells.length - 1) {
                nextCell = allEditableCells[currentIndex + 1];
            }
        } else if (key === 'ArrowLeft') {
            if (currentIndex > 0) {
                nextCell = allEditableCells[currentIndex - 1];
            }
        } else if (key === 'ArrowDown') {
            const currentRect = currentCell.getBoundingClientRect();
            let bestCandidate = null;
            let minDistance = Infinity;
            for (const cell of allEditableCells) {
                if (cell === currentCell) continue;
                const cellRect = cell.getBoundingClientRect();
                if (cellRect.top > currentRect.bottom - 5 && Math.abs(cellRect.left - currentRect.left) < 20) {
                    const distance = Math.hypot(cellRect.left - currentRect.left, cellRect.top - currentRect.top);
                    if (distance < minDistance) {
                        minDistance = distance;
                        bestCandidate = cell;
                    }
                }
            }
            nextCell = bestCandidate;
        } else if (key === 'ArrowUp') {
            const currentRect = currentCell.getBoundingClientRect();
            let bestCandidate = null;
            let minDistance = Infinity;
            for (const cell of allEditableCells) {
                if (cell === currentCell) continue;
                const cellRect = cell.getBoundingClientRect();
                if (cellRect.bottom < currentRect.top + 5 && Math.abs(cellRect.left - currentRect.left) < 20) {
                    const distance = Math.hypot(cellRect.left - currentRect.left, cellRect.top - currentRect.top);
                    if (distance < minDistance) {
                        minDistance = distance;
                        bestCandidate = cell;
                    }
                }
            }
            nextCell = bestCandidate;
        }

        if (nextCell) {
            nextCell.focus();
        }
    };
    
    const handleAddLine = () => {
        setLines(prevLines => {
            const newLineNumber = prevLines.length > 0 ? Math.max(...prevLines.map(l => l.number)) + 1 : 1;
            const newLine = createNewLine(newLineNumber);
            setSelectedLineId(newLine.id);
            return [...prevLines, newLine];
        });
    };

    const handleRemoveLine = () => {
        if (!selectedLineId || lines.length === 0) return;
        setLines(prevLines => {
            const newLines = prevLines.filter(line => line.id !== selectedLineId);
            if (newLines.length > 0) {
                const selectedExists = newLines.some(line => line.id === selectedLineId);
                if (!selectedExists) {
                    setSelectedLineId(newLines[0].id);
                }
            } else {
                setSelectedLineId('');
            }
            return newLines;
        });
    };
    
    const handleAddModel = () => {
        if (!selectedLineId) return;
        setLines(prevLines => prevLines.map(line => 
            line.id === selectedLineId
                ? { ...line, models: [...line.models, createNewModel()] }
                : line
        ));
    };

    const handleRemoveModel = () => {
        if (!selectedLineId) return;
        setLines(prevLines => prevLines.map(line => {
            if (line.id === selectedLineId && line.models.length > 1) {
                return { ...line, models: line.models.slice(0, -1) };
            }
            return line;
        }));
    };
    
    const handleCellUpdate = (lineIndex, modelIndex, field, value, hourIndex = null) => {
        setLines(prevLines => {
            const newLines = [...prevLines];
            const line = newLines[lineIndex];
            if (hourIndex !== null) {
                line.models[modelIndex][field][hourIndex] = value;
            } else {
                line.models[modelIndex][field] = value;
            }
            return newLines;
        });
    };
    
    const handleLinePeopleUpdate = (lineIndex, value) => {
        setLines(prevLines => {
            const newLines = [...prevLines];
            newLines[lineIndex].people = value;
            return newLines;
        });
    };
    
    const handlePartNoBlur = (e, lineIndex, modelIndex) => {
        const userInput = e.target.textContent.trim().toUpperCase();
        let updatedPartNo = userInput;
        let updatedUph = '';

        if (userInput) {
            const match = partDatabase.find(entry => entry.model.toUpperCase() === userInput || entry.aliases.map(a => a.toUpperCase()).includes(userInput));
            if (match) {
                updatedPartNo = match.model;
                updatedUph = match.uph;
            }
        }
        
        e.target.textContent = updatedPartNo;

        setLines(prevLines => {
            const newLines = [...prevLines];
            newLines[lineIndex].models[modelIndex].partNo = updatedPartNo;
            newLines[lineIndex].models[modelIndex].uph = updatedUph;
            return newLines;
        });
    };
    
    // --- PERSISTENCIA ---
    const saveData = () => {
        try {
            localStorage.setItem('bmAssemblyData', JSON.stringify(lines));
            setSaveStatus('saving');
            setTimeout(() => {
                setSaveStatus('saved');
                setTimeout(() => setSaveStatus('idle'), 1500);
            }, 300);
        } catch (error) {
            console.error("Error saving data to localStorage", error);
        }
    };
    
    const clearData = () => {
        if (window.confirm('¿Estás seguro de que quieres borrar todos los datos? Esta acción no se puede deshacer.')) {
            localStorage.removeItem('bmAssemblyData');
            const initialLines = [createNewLine(1)];
            setLines(initialLines);
            setSelectedLineId(initialLines[0].id);
        }
    };
    
    // --- EXPORTAR A IMAGEN ---
    const exportAsImage = async () => {
        if (!window.html2canvas || !mainTableRef.current) {
            alert('La librería para exportar imágenes no está lista.');
            return;
        }
        setIsExporting(true);
        try {
            const canvas = await window.html2canvas(mainTableRef.current, { scale: 2 });
            setPreviewImageSrc(canvas.toDataURL('image/png'));
            setIsModalOpen(true);
        } catch (error) {
            console.error('Error generating canvas:', error);
            alert('Hubo un error al generar la imagen.');
        } finally {
            setIsExporting(false);
        }
    };

    // --- UTILIDADES DE UI (GROUPERS) ---
     const calculateGrouperPositions = useCallback(() => {
        if (ot1HeaderRef.current && ot2HeaderRef.current && mainTableRef.current && toggleOt1BtnRef.current && toggleOt2BtnRef.current) {
            const tableRect = mainTableRef.current.getBoundingClientRect();
            const r1 = ot1HeaderRef.current.getBoundingClientRect();
            const r2 = ot2HeaderRef.current.getBoundingClientRect();
            toggleOt1BtnRef.current.style.left = `${r1.left - tableRect.left + r1.width / 2}px`;
            toggleOt2BtnRef.current.style.left = `${r2.left - tableRect.left + r2.width}px`;
        }
    }, []);

    useEffect(() => {
        calculateGrouperPositions();
        window.addEventListener('resize', calculateGrouperPositions);
        return () => window.removeEventListener('resize', calculateGrouperPositions);
    }, [lines, overtimeVisibility, calculateGrouperPositions]);


    const toggleOvertimeGroup = (group) => {
        setOvertimeVisibility(prev => ({...prev, [group]: !prev[group]}));
    };

    // --- RENDERIZADO ---
    return (
        <>
        <style>{`
            :root { 
                --bg-page: #eef2f9; --bg-container: #ffffff; --text-dark: #2d3748; 
                --text-light: #4a5568; --border-color: #cbd5e1; --header-bg: #2d3748; 
                --overtime-bg: #4a5a70; --primary: #2d3748; --primary-hover: #4a5568; 
                --danger: #b91c1c; --danger-hover: #991b1b; --success: #51cf66; 
                --cell-result-bg: #ffffff; --cell-idle-bg: #ffffff; --cell-ng-bg: #feebf0; 
                --cell-line-bg: #edf2ff; --total-line-bg: #e9ecef; --footer-target-bg: #dbeafe; 
                --footer-rate-bg: #ccddff; --footer-total-header-bg: #374151; 
                --footer-grand-total-bg: #f7fafc;
                --rate-bg-bad: #fecaca; --rate-text-bad: #991b1b;
                --rate-bg-ok: #fef08a; --rate-text-ok: #854d0e;
                --rate-bg-good: #bbf7d0; --rate-text-good: #166534;
            }
            body { 
                font-family: 'Inter', sans-serif; background-color: var(--bg-page); 
                color: var(--text-light); margin: 0; padding: 2rem 0;
            }
            .app-container { 
                margin: 2rem auto; padding: 2rem; background-color: var(--bg-container); 
                border-radius: 12px; 
                box-shadow: 0 10px 25px -5px rgba(0,0,0,0.05), 0 10px 10px -5px rgba(0,0,0,0.04); 
                max-width: 95%; 
            }
            .app-header { 
                display: flex; justify-content: space-between; align-items: center; 
                margin-bottom: 1.5rem; flex-wrap: wrap; gap: 1rem;
            }
            h2 { 
                color: var(--text-dark); font-weight: 700; font-size: 1.75rem; margin: 0;
            }
            .controls-container { 
                display: flex; align-items: center; gap: 0.75rem; flex-wrap: wrap; 
            }
            .table-wrapper { position: relative; overflow-x: auto; }
            table { 
                border-collapse: collapse; width: 100%; border-radius: 8px; 
                overflow: hidden; border: 1px solid var(--border-color); 
            }
            th, td { 
                border: 1px solid var(--border-color); text-align: center; padding: 0.5rem; 
                font-size: 0.75rem; vertical-align: middle; transition: all 0.2s ease-in-out; 
            }
            thead th { 
                background-color: var(--header-bg); color: white; font-weight: 600; 
                text-transform: uppercase; letter-spacing: 0.5px; position: sticky;
                top: 0; z-index: 2;
            }
            thead th.no-uppercase { text-transform: none; }
            .header-top-row th { font-size: 0.9rem; padding: 0.75rem; }
            .overtime { background-color: var(--overtime-bg); }
            .cell-line { background-color: var(--cell-line-bg); font-weight: 600; color: var(--primary); width: 1%; white-space: nowrap; }
            input.uph-input { width: 50px; border: none; background: transparent; text-align: center; font-weight: 600; color: var(--text-dark); pointer-events: none; }
            .concept-label { font-weight: 600; text-align: center; background-color: #fff; }
            .cell-uph { user-select: none; }
            td[contenteditable]:focus { outline: none; background-color: #f0f3ff; }
            .cell-result { background-color: var(--cell-result-bg); }
            .cell-result.total-sum { font-weight: 700; }
            .cell-idle { background-color: var(--cell-idle-bg); }
            .cell-idle.total-sum { font-weight: 700; }
            .cell-ng { background-color: var(--cell-ng-bg); }
            .cell-ng.total-sum { font-weight: 700; }
            .cell-plan { background-color: #fff; font-weight: 700; }
            .cell-part-no { background-color: #fff; font-weight: 700; white-space: nowrap; width: 1%; }
            .total-line-row td { font-weight: 600; background-color: var(--total-line-bg); }
            .grand-total-cell {
                background-color: var(--footer-grand-total-bg); color: var(--text-dark);
                font-size: 1.25rem; vertical-align: middle;
            }
            .comments-cell { font-weight: 500; color: #c53030; white-space: pre-wrap; text-align: left; vertical-align: top; background-color: #f7fafc; }
            .btn { border: none; padding: 0.6rem 1rem; border-radius: 6px; cursor: pointer; font-size: 0.8rem; font-weight: 600; transition: all 0.2s; }
            .btn:disabled { opacity: 0.6; cursor: not-allowed; }
            .btn-primary { background-color: var(--primary); color: white; }
            .btn-primary:hover:not(:disabled) { background-color: var(--primary-hover); }
            .btn-danger { background-color: var(--danger); color: white; }
            .btn-danger:hover:not(:disabled) { background-color: var(--danger-hover); }
            .btn-success { background-color: var(--success) !important; color: white; }
            .line-selector { padding: 0.5rem; border-radius: 6px; border: 1px solid var(--border-color); font-weight: 500; }
            tfoot tr td { font-weight: 700; }
            .footer-result td { background-color: var(--header-bg); color: white; }
            .footer-result td.footer-total-header { background-color: var(--footer-total-header-bg); }
            .footer-target td { background-color: var(--footer-target-bg); color: var(--text-dark); }
            .footer-rate td { background-color: var(--footer-rate-bg); color: var(--text-dark); }
            .footer-rate td.rate-good { background-color: var(--rate-bg-good); color: var(--rate-text-good); }
            .footer-rate td.rate-ok { background-color: var(--rate-bg-ok); color: var(--rate-text-ok); }
            .footer-rate td.rate-bad { background-color: var(--rate-bg-bad); color: var(--rate-text-bad); }
            .grouper-controls { height: 20px; margin-bottom: 2px; position: relative; }
            .grouper-toggle { position: absolute; bottom: 0; transform: translateX(-50%); width: 20px; height: 20px; background-color: var(--bg-container); border: 1px solid var(--border-color); color: var(--text-light); cursor: pointer; display: flex; align-items: center; justify-content: center; font-weight: bold; line-height: 1; border-radius: 4px; z-index: 5; }
            .hide-ot-1 .ot-col-1, .hide-ot-2 .ot-col-2 { width: 0; min-width: 0; padding: 0; font-size: 0; border: none; overflow: hidden; }
            .hide-ot-1 .ot-col-1 > *, .hide-ot-2 .ot-col-2 > * { display: none; }
            .image-preview-modal { position: fixed; top: 0; left: 0; width: 100%; height: 100%; background-color: rgba(0,0,0,0.6); display: flex; justify-content: center; align-items: center; z-index: 1000; }
            .image-preview-content { background-color: white; padding: 2rem; border-radius: 8px; box-shadow: 0 5px 15px rgba(0,0,0,0.3); text-align: center; }
            .image-preview-content img { max-width: 80vw; max-height: 70vh; border: 1px solid var(--border-color); margin-bottom: 1rem; }
            .image-preview-content p { margin-bottom: 1rem; font-weight: 500; color: var(--text-dark); }
        `}</style>

        <div className="app-container">
            <div className="app-header">
                <h2>Resultados Hora por Hora de Ensamble BM</h2>
                <div className="controls-container">
                    <label htmlFor="lineSelector">Línea:</label>
                    <select id="lineSelector" className="line-selector" value={selectedLineId} onChange={(e) => setSelectedLineId(e.target.value)}>
                        {lines.map(line => <option key={line.id} value={line.id}>Line #{line.number}</option>)}
                    </select>
                    <button onClick={handleAddModel} className="btn btn-primary">Añadir Modelo</button>
                    <button onClick={handleRemoveModel} className="btn btn-danger">Eliminar Modelo</button>
                    <button onClick={handleAddLine} className="btn btn-primary">Añadir Línea</button>
                    <button onClick={handleRemoveLine} className="btn btn-danger">Eliminar Línea</button>
                    <button onClick={saveData} className={`btn ${saveStatus === 'saved' ? 'btn-success' : 'btn-primary'}`}>
                      {saveStatus === 'idle' && 'Guardar Datos'}
                      {saveStatus === 'saving' && 'Guardando...'}
                      {saveStatus === 'saved' && '¡Guardado!'}
                    </button>
                    <button onClick={clearData} className="btn btn-danger">Borrar Datos</button>
                    <button onClick={exportAsImage} className="btn btn-primary" disabled={isExporting}>
                        {isExporting ? 'Generando...' : 'Exportar a Imagen'}
                    </button>
                </div>
            </div>

            <div className="table-wrapper">
                <div className="grouper-controls">
                    <button ref={toggleOt1BtnRef} onClick={() => toggleOvertimeGroup('group1')} className="grouper-toggle">{overtimeVisibility.group1 ? '−' : '+'}</button>
                    <button ref={toggleOt2BtnRef} onClick={() => toggleOvertimeGroup('group2')} className="grouper-toggle">{overtimeVisibility.group2 ? '−' : '+'}</button>
                </div>
                <table ref={mainTableRef} className={`${!overtimeVisibility.group1 ? 'hide-ot-1' : ''} ${!overtimeVisibility.group2 ? 'hide-ot-2' : ''}`}>
                    <thead>
                        <tr className="header-top-row">
                            <th colSpan="6">HOURLY RESULTS BM ASSEMBLY</th>
                            <th className="overtime ot-col-1 no-uppercase">Over Time</th>
                            <th></th><th className="overtime no-uppercase" colSpan="2">Break<br/>(20 min.)</th><th></th>
                            <th className="overtime no-uppercase" colSpan="2">Break<br/>(30 min.)</th><th colSpan="2"></th>
                            <th className="overtime no-uppercase">Break<br/>(10 min.)</th><th></th><th className="overtime ot-col-2 no-uppercase" colSpan="2">Over Time</th>
                            <th colSpan="4" className="no-uppercase">{dateHeader}</th>
                        </tr>
                        <tr>
                            <th className="no-uppercase">Line</th><th className="no-uppercase">People</th><th className="no-uppercase">Model</th><th>UPH</th><th className="no-uppercase">Plan</th><th className="no-uppercase">Concept</th>
                            <th ref={ot1HeaderRef} className="ot-col-1">06:00-07:00</th>
                            <th>07:00-08:00</th><th>08:00-09:00</th><th>09:00-10:00</th><th>10:00-11:00</th>
                            <th>11:00-12:00</th><th>12:00-13:00</th><th>13:00-14:00</th><th>14:00-15:00</th>
                            <th>15:00-16:00</th><th>16:00-17:00</th>
                            <th ref={ot2HeaderRef} className="ot-col-2">17:00-18:00</th>
                            <th className="ot-col-2">18:00-19:00</th>
                            <th className="no-uppercase">Prod. Result</th><th className="no-uppercase">Idle Time (min)</th><th className="no-uppercase">NG In Process</th><th className="no-uppercase">Comments</th>
                        </tr>
                    </thead>
                    <tbody>
                        {lines.map((line, lineIndex) => {
                            const totalRowSpan = line.models.length * 3;
                            const hourlyTotals = Array(13).fill(0);
                            line.models.forEach(m => m.results.forEach((r, i) => hourlyTotals[i] += parseFloat(r) || 0));

                            return (
                                <React.Fragment key={line.id}>
                                    {line.models.map((model, modelIndex) => (
                                        <React.Fragment key={`${line.id}-${modelIndex}`}>
                                            <tr>
                                                {modelIndex === 0 && <td className="cell-line" rowSpan={totalRowSpan}>Line #{line.number}</td>}
                                                {modelIndex === 0 && <td className="cell-line" rowSpan={totalRowSpan} contentEditable suppressContentEditableWarning onBlur={(e) => handleLinePeopleUpdate(lineIndex, e.target.textContent)} onKeyDown={handleKeyDown} onFocus={handleFocus}>{line.people}</td>}
                                                <td className="cell-part-no" rowSpan="3" contentEditable suppressContentEditableWarning onBlur={(e) => handlePartNoBlur(e, lineIndex, modelIndex)} onKeyDown={handleKeyDown} onFocus={handleFocus}>{model.partNo}</td>
                                                <td className="cell-uph" rowSpan="3"><input className="uph-input" type="text" readOnly value={model.uph} /></td>
                                                <td className="cell-plan" rowSpan="3" contentEditable suppressContentEditableWarning onBlur={(e) => handleCellUpdate(lineIndex, modelIndex, 'plan', e.target.textContent)} onKeyDown={handleKeyDown} onFocus={handleFocus}>{model.plan}</td>
                                                <td className="concept-label">Result</td>
                                                {model.results.map((result, i) => <td key={i} className={`cell-result ${getOvertimeClass(i)}`} contentEditable suppressContentEditableWarning onBlur={(e) => handleCellUpdate(lineIndex, modelIndex, 'results', e.target.textContent, i)} onKeyDown={handleKeyDown} onFocus={handleFocus}>{result}</td>)}
                                                <td rowSpan="3" className="cell-result total-sum">{calculateSum(model.results) || ''}</td>
                                                <td rowSpan="3" className="cell-idle total-sum">{calculateSum(model.idleTimes) || ''}</td>
                                                <td rowSpan="3" className="cell-ng total-sum">{calculateSum(model.ngInProcess) || ''}</td>
                                                <td rowSpan="3" className="comments-cell" contentEditable suppressContentEditableWarning onBlur={(e) => handleCellUpdate(lineIndex, modelIndex, 'comments', e.target.textContent)} onKeyDown={handleKeyDown} onFocus={handleFocus}>{model.comments}</td>
                                            </tr>
                                            <tr>
                                                <td className="concept-label">Idle Time (min)</td>
                                                {model.idleTimes.map((time, i) => <td key={i} className={`cell-idle ${getOvertimeClass(i)}`} contentEditable suppressContentEditableWarning onBlur={(e) => handleCellUpdate(lineIndex, modelIndex, 'idleTimes', e.target.textContent, i)} onKeyDown={handleKeyDown} onFocus={handleFocus}>{time}</td>)}
                                            </tr>
                                            <tr>
                                                <td className="concept-label">NG In Process</td>
                                                {model.ngInProcess.map((ng, i) => <td key={i} className={`cell-ng ${getOvertimeClass(i)}`} contentEditable suppressContentEditableWarning onBlur={(e) => handleCellUpdate(lineIndex, modelIndex, 'ngInProcess', e.target.textContent, i)} onKeyDown={handleKeyDown} onFocus={handleFocus}>{ng}</td>)}
                                            </tr>
                                        </React.Fragment>
                                    ))}
                                    <tr className="total-line-row">
                                        <td colSpan="6">Hourly Total for Line #{line.number}</td>
                                        {hourlyTotals.map((total, i) => <td key={i} className={getOvertimeClass(i)}>{total || ''}</td>)}
                                        <td>{calculateSum(hourlyTotals) || ''}</td>
                                        <td>{calculateSum(line.models.flatMap(m => m.idleTimes)) || ''}</td>
                                        <td>{calculateSum(line.models.flatMap(m => m.ngInProcess)) || ''}</td>
                                        <td></td>
                                    </tr>
                                </React.Fragment>
                            );
                        })}
                    </tbody>
                    <tfoot>
                        <tr className="footer-result">
                            <td colSpan="6">Hourly Result</td>
                            {footerData.grandTotals.hourly.map((total, i) => <td key={i} className={getOvertimeClass(i)}>{total || ''}</td>)}
                            <td colSpan="2" className="footer-total-header">TOTAL PLAN</td>
                            <td colSpan="2" className="footer-total-header">TOTAL PRODUCTION</td>
                        </tr>
                        <tr className="footer-target">
                            <td colSpan="6">Hourly Target</td>
                            {footerData.hourlyTarget.map((target, i) => <td key={i} className={getOvertimeClass(i)}>{target}</td>)}
                            <td colSpan="2" className="grand-total-cell" rowSpan="2">{footerData.grandTotals.totalPlan || ''}</td>
                            <td colSpan="2" className="grand-total-cell" rowSpan="2">{footerData.grandTotals.prodResult || ''}</td>
                        </tr>
                        <tr className="footer-rate">
                            <td colSpan="6">RATE %</td>
                            {footerData.rateTotals.map((rate, i) => <td key={i} className={`${getOvertimeClass(i)} ${rate.colorClass}`}>{rate.text}</td>)}
                        </tr>
                    </tfoot>
                </table>
            </div>
            
            {isModalOpen && (
                <div className="image-preview-modal" onClick={() => setIsModalOpen(false)}>
                    <div className="image-preview-content" onClick={(e) => e.stopPropagation()}>
                        <p>Haz clic derecho en la imagen y selecciona "Copiar imagen".</p>
                        <img src={previewImageSrc} alt="Vista previa de la tabla" />
                        <button onClick={() => setIsModalOpen(false)} className="btn btn-primary">Cerrar</button>
                    </div>
                </div>
            )}
        </div>
        </>
    );
}

