let isRecording = false;
let recognition = null;
let finalTranscript = '';

if ('SpeechRecognition' in window || 'webkitSpeechRecognition' in window) {
    const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
    recognition = new SpeechRecognition();
    recognition.continuous = true;
    recognition.interimResults = true;
    recognition.lang = 'ja-JP';

    recognition.onresult = (event) => {
        let interimTranscript = '';
        for (let i = event.resultIndex; i < event.results.length; ++i) {
            if (event.results[i].isFinal) {
                let text = event.results[i][0].transcript;
                if (!text.endsWith('。')) text += '。';
                finalTranscript += text + '\n';
            } else {
                interimTranscript += event.results[i][0].transcript;
            }
        }
        document.getElementById('full-text').value = finalTranscript;
        document.getElementById('realtime-text').innerText = interimTranscript || '...';
        
        const textarea = document.getElementById('full-text');
        textarea.scrollTop = textarea.scrollHeight;
    };

    recognition.onend = () => {
        if (isRecording) {
            try {
                recognition.start();
            } catch(e) {
                console.error("再始動エラー:", e);
                isRecording = false;
                updateUI();
            }
        } else {
            document.getElementById('realtime-text').innerText = '録音が停止されました。';
            updateUI();
        }
    };
    
    recognition.onerror = (event) => {
        console.error('Speech recognition error', event.error);
        if (event.error !== 'no-speech') {
            isRecording = false;
            updateUI();
        }
        
        const rtText = document.getElementById('realtime-text');
        if (event.error === 'not-allowed') {
            rtText.innerText = '⚠️ エラー: ブラウザがマイクをブロックしています';
            alert('【マイクへのアクセスが拒否されています】\nURLバーの左側（鍵マーク）をクリックし、マイクを「許可」にしてからページを再読み込みしてください。');
        } else if (event.error === 'audio-capture') {
            rtText.innerText = '⚠️ エラー: パソコン本体がマイク入力を拾えていません';
            alert('【マイクが見つかりません】\nMacの「システム設定」＞「プライバシーとセキュリティ」＞「マイク」を確認し、Chromeへの許可が下りているか確認してください。');
        } else if (event.error === 'no-speech') {
            rtText.innerText = '...（音声が検出されていません）';
        } else {
            rtText.innerText = '⚠️ 得体の知れないエラー発生: ' + event.error;
        }
    };
} else {
    alert('お使いのブラウザは音声機能に未対応です。Google Chromeをご利用ください。');
}

function startRecording() {
    if (!recognition) return;
    
    isRecording = true;
    finalTranscript = document.getElementById('full-text').value;
    if (finalTranscript !== '' && !finalTranscript.endsWith('\n')) {
        finalTranscript += '\n';
    }
    
    // UIをすぐに更新（ボタンを緑にする）
    updateUI();
    document.getElementById('realtime-text').innerText = '🎤 音声を入力してください...（エラーがあればここに表示されます）';
    
    try {
        recognition.start();
    } catch(e) {
        console.error(e);
    }
}

function stopRecording() {
    isRecording = false;
    if (recognition) recognition.stop();
    updateUI();
}

function updateUI() {
    const startBtn = document.getElementById('start-btn');
    const stopBtn = document.getElementById('stop-btn');
    const indicator = document.getElementById('status-indicator');
    
    startBtn.disabled = isRecording;
    stopBtn.disabled = !isRecording;
    
    if (isRecording) {
        startBtn.classList.add('recording-active');
        indicator.textContent = '⚫ 録音中';
        indicator.classList.add('is-recording');
        startBtn.innerHTML = '🎤 録音しています...';
    } else {
        startBtn.classList.remove('recording-active');
        indicator.textContent = '待機中';
        indicator.classList.remove('is-recording');
        startBtn.innerHTML = '🎤 録音開始';
    }
}

function classifySentence(sentence) {
    const sKeywords = ["痛い", "つらい", "しびれる", "だるい", "動かしにくい", "不安", "眠れない", "訴え"];
    const oKeywords = ["ROM", "MMT", "度", "cm", "kg", "mmHg", "回", "秒", "歩行", "握力", "バイタル", "腫脹", "熱感", "発赤"];
    const aKeywords = ["考えられる", "原因", "問題", "改善", "低下", "制限", "リスク", "評価"];
    const pKeywords = ["プログラム", "目標", "実施", "継続", "指導", "週", "セット", "退院", "自主トレ", "計画"]; 

    let sScore = sKeywords.filter(k => sentence.includes(k)).length;
    let oScore = oKeywords.filter(k => sentence.includes(k)).length;
    let aScore = aKeywords.filter(k => sentence.includes(k)).length;
    let pScore = pKeywords.filter(k => sentence.includes(k)).length;

    let maxScore = Math.max(sScore, oScore, aScore, pScore);
    if (maxScore === 0) return "U";

    if (maxScore === pScore) return "P";
    if (maxScore === aScore) return "A";
    if (maxScore === oScore) return "O";
    if (maxScore === sScore) return "S";
    
    return "U";
}

function convertToSOAP() {
    const text = document.getElementById('full-text').value;
    const sentences = text.split(/[。\n]+/).map(s => s.trim()).filter(s => s.length > 0);
    
    if (sentences.length === 0) {
        alert('変換するテキストがありません。');
        return;
    }
    
    const soapList = { 'S': [], 'O': [], 'A': [], 'P': [], 'U': [] };
    sentences.forEach(sentence => {
        let formattedSentence = sentence + '。';
        const cat = classifySentence(sentence);
        soapList[cat].push(formattedSentence);
    });
    
    const updateList = (id, items) => {
        const ul = document.getElementById(`soap-${id}`);
        if (items.length > 0) {
            ul.innerHTML = items.map(s => `<li>${s}</li>`).join('');
        } else {
            ul.innerHTML = '<li class="empty-msg">なし</li>';
        }
    };
    
    updateList('S', soapList['S']);
    updateList('O', soapList['O']);
    updateList('A', soapList['A']);
    updateList('P', soapList['P']);
    updateList('U', soapList['U']);
    
    document.querySelector('.soap-grid').scrollIntoView({ behavior: 'smooth' });
}

window.addEventListener('DOMContentLoaded', () => {
    const emptyElements = ['S', 'O', 'A', 'P', 'U'];
    emptyElements.forEach(id => {
        document.getElementById(`soap-${id}`).innerHTML = '<li class="empty-msg">なし</li>';
    });
});
