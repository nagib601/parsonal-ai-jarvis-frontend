import React, { useState, useEffect, useRef } from 'react';
import TopBar from './TopBar';
import { RightWidgets } from './RightWidgets';
import { SystemLog } from './BottomPanel';

const Terminal = () => {
    const [history, setHistory] = useState([]);
    const [transcript, setTranscript] = useState('');
    const [language, setLanguage] = useState('en-US'); // Default to English
    const [needsActivation, setNeedsActivation] = useState(false); // For Lively Wallpaper click-to-activate
    const [micGranted, setMicGranted] = useState(false);
    const endOfTextRef = useRef(null);
    const currentTextRef = useRef('');
    const isJarvisSpeakingRef = useRef(false);
    const audioUnlockedRef = useRef(false);
    const recognitionRef = useRef(null);
    const isStartedRef = useRef(null);
    const micStreamRef = useRef(null); // Keep mic stream alive to hold permission
    const ttsAudioRef = useRef(new Audio()); // Persistent audio element for TTS
    const audioContextRef = useRef(null);
    const audioSourceRef = useRef(null);
    const wakeLockRef = useRef(null);
    const keepAliveVideoRef = useRef(null); // Silent video trick for background priority
    const keepAliveAudioRef = useRef(null); // For silent loop to prevent throttling

    // ─── Mic Permission Bootstrap ─────────────────────────────────────────────
    // Open the mic stream ONCE and keep it alive. This is the key trick for
    // Lively Wallpaper / WebView2: once getUserMedia resolves, WebView2 marks the
    // origin as mic-allowed, and SpeechRecognition can then start without a second
    // permission prompt.
    const requestMicPermission = async () => {
        if (micStreamRef.current) return true; // already have it
        try {
            const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
            micStreamRef.current = stream; // hold stream to keep permission alive
            setMicGranted(true);
            setNeedsActivation(false);
            console.log('Mic permission granted and stream held open.');
            // Notify blob.jsx (and any other listeners) that mic is ready.
            // Pass the stream so they can reuse it without a second getUserMedia call.
            window.dispatchEvent(new CustomEvent('mic-permission-granted', { detail: { stream } }));
            return true;
        } catch (err) {
            console.warn('Mic permission denied or not yet granted:', err);
            setNeedsActivation(true);
            return false;
        }
    };

    // Unlock AudioContext for WebView2/Lively Wallpaper autoplay policy
    useEffect(() => {
        const unlockAudio = () => {
            if (audioUnlockedRef.current) return;
            try {
                const ctx = new (window.AudioContext || window.webkitAudioContext)();
                const buffer = ctx.createBuffer(1, 1, 22050);
                const source = ctx.createBufferSource();
                source.buffer = buffer;
                source.connect(ctx.destination);
                source.start(0);
                ctx.resume().then(() => {
                    audioUnlockedRef.current = true;
                    console.log('AudioContext unlocked for autoplay');
                });
            } catch (e) {
                console.warn('AudioContext unlock failed:', e);
            }
        };
        document.addEventListener('click', unlockAudio, { once: true });
        document.addEventListener('keydown', unlockAudio, { once: true });
        document.addEventListener('touchstart', unlockAudio, { once: true });
        setTimeout(unlockAudio, 500);
        return () => {
            document.removeEventListener('click', unlockAudio);
            document.removeEventListener('keydown', unlockAudio);
            document.removeEventListener('touchstart', unlockAudio);
        };
    }, []);

    // Try to get mic immediately on mount (works if Lively already allowed it)
    useEffect(() => {
        requestMicPermission();
        return () => {
            // Release mic stream on unmount
            if (micStreamRef.current) {
                micStreamRef.current.getTracks().forEach(t => t.stop());
                micStreamRef.current = null;
            }
        };
    }, []);

    // Safe recognition starter — waits for mic grant before starting
    const safeStartRecognition = async (recognition) => {
        if (isStartedRef.current === 'starting' || isStartedRef.current === 'running' || isJarvisSpeakingRef.current) return;
        
        // Ensure mic permission is held
        const granted = await requestMicPermission();
        if (!granted) return;

        try {
            isStartedRef.current = 'starting';
            recognition.start();
        } catch (e) {
            isStartedRef.current = null;
            if (e.name === 'InvalidStateError') {
                // Already started, ignore
            } else {
                console.warn('recognition.start() failed:', e);
            }
        }
    };

    // Keep-Alive: Silent audio loop and Wake Lock
    useEffect(() => {
        const startKeepAlive = async () => {
            // 1. Request Wake Lock to prevent process throttling
            if ('wakeLock' in navigator) {
                try {
                    wakeLockRef.current = await navigator.wakeLock.request('screen');
                    console.log('Wake Lock active');
                } catch (err) {
                    console.warn('Wake Lock failed:', err);
                }
            }

            // 2. Silent audio loop to keep audio output "warm" in background
            if (!keepAliveAudioRef.current) {
                // A tiny base64 silent mp3
                const silentMp3 = "data:audio/wav;base64,UklGRigAAABXQVZFZm10IBAAAAABAAEARKwAAIhYAQACABAAZGF0YQAAAAA=";
                const audio = new Audio(silentMp3);
                audio.loop = true;
                keepAliveAudioRef.current = audio;
            }
        };

        const enableKeepAlive = () => {
            if (keepAliveAudioRef.current) {
                keepAliveAudioRef.current.play().catch(() => {});
            }
            if (keepAliveVideoRef.current) {
                keepAliveVideoRef.current.play().catch(() => {});
            }
            startKeepAlive();

            // Initialize WebAudio context on first interaction
            if (!audioContextRef.current) {
                const ctx = new (window.AudioContext || window.webkitAudioContext)();
                audioContextRef.current = ctx;
                
                // Route the TTS audio through the context
                const source = ctx.createMediaElementSource(ttsAudioRef.current);
                source.connect(ctx.destination);
                audioSourceRef.current = source;
            }
        };

        document.addEventListener('click', enableKeepAlive, { once: true });
        return () => {
            document.removeEventListener('click', enableKeepAlive);
            if (wakeLockRef.current) wakeLockRef.current.release();
            if (keepAliveAudioRef.current) keepAliveAudioRef.current.pause();
        };
    }, []);

    // Auto-scroll to bottom when new text arrives
    useEffect(() => {
        if (endOfTextRef.current) {
            endOfTextRef.current.scrollIntoView({ behavior: 'smooth' });
        }
    }, [transcript, history]);

    useEffect(() => {
        const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
        if (!SpeechRecognition) {
            console.warn('Speech Recognition API not supported in this browser.');
            setTranscript('Speech Recognition is not supported in your browser. Please use Chrome or Edge.');
            return;
        }

        const recognition = new SpeechRecognition();
        recognition.continuous = true;
        recognition.interimResults = true;
        recognition.lang = language;
        recognitionRef.current = recognition;
        isStartedRef.current = null;

        // Heartbeat to ensure recognition stays alive in background
        const heartbeat = setInterval(() => {
            if (isStartedRef.current !== 'running' && !isJarvisSpeakingRef.current && !needsActivation) {
                console.log('Heartbeat: Recognition not running, restarting...');
                safeStartRecognition(recognition);
            }
        }, 5000);

        const callGroq = async (text) => {
            try {
                const res = await fetch('http://localhost:5000/api/chat', {
                    method: 'POST',
                    headers: {
                        'Content-Type': 'application/json'
                    },
                    body: JSON.stringify({ text, language })
                });
                
                if (!res.ok) {
                    let errMsg = `API returned status ${res.status}`;
                    try {
                        const errorData = await res.json();
                        if (errorData.error) {
                            errMsg = errorData.error;
                        }
                    } catch(e) {}
                    console.error("Backend API Error:", errMsg);
                    return { error: errMsg };
                }
                
                const data = await res.json();
                if (data.reply) {
                    return data;
                } else {
                    console.error("Unexpected backend response:", data);
                    return { error: "Unexpected API response format." };
                }
            } catch (err) {
                console.error("Backend Fetch Error:", err);
                return { error: "Cannot connect to J.A.R.V.I.S. backend. Please ensure the server is running." };
            }
        };

        let silenceTimer = null;

        recognition.onstart = () => {
            isStartedRef.current = 'running';
        };

        recognition.onresult = (event) => {
            if (isJarvisSpeakingRef.current) return;
            
            clearTimeout(silenceTimer);
            
            let currentSessionTranscript = '';
            let isFinal = false;
            
            for (let i = 0; i < event.results.length; i++) {
                currentSessionTranscript += event.results[i][0].transcript;
                if (event.results[i].isFinal) {
                    isFinal = true;
                }
            }
            currentTextRef.current = currentSessionTranscript;
            setTranscript(currentSessionTranscript);

            if (isFinal) {
                recognition.stop();
            } else {
                silenceTimer = setTimeout(() => {
                    recognition.stop();
                }, 1500); // Slightly longer for background stability
            }
        };

        recognition.onerror = (event) => {
            isStartedRef.current = null;
            if (event.error === 'no-speech') {
                // If no speech, just restart silently
                safeStartRecognition(recognition);
                return;
            }
            if (event.error === 'aborted') return;
            if (event.error === 'not-allowed' || event.error === 'service-not-allowed') {
                // WebView2/Lively blocked mic — clear our cached stream and re-request
                console.warn('Mic blocked by WebView2, clearing stream and waiting for user click...');
                if (micStreamRef.current) {
                    micStreamRef.current.getTracks().forEach(t => t.stop());
                    micStreamRef.current = null;
                }
                setMicGranted(false);
                setNeedsActivation(true);
                return;
            }
            console.error('Speech recognition error:', event.error);
        };

        recognition.onend = async () => {
            isStartedRef.current = null;
            if (isJarvisSpeakingRef.current) return;

            const userText = currentTextRef.current.trim();
            if (userText) {
                setHistory(prev => [...prev, { role: 'user', text: userText }]);
                setTranscript('');
                currentTextRef.current = '';
                
                isJarvisSpeakingRef.current = true;
                
                try {
                    const data = await callGroq(userText);
                    
                    if (data.error) {
                        setHistory(prev => [...prev, { role: 'jarvis', text: `ERROR: ${data.error}` }]);
                        isJarvisSpeakingRef.current = false;
                        safeStartRecognition(recognition);
                        return;
                    }

                    setHistory(prev => [...prev, { role: 'jarvis', text: data.reply }]);
                    
                    // Use the estimated duration from backend to wait before listening again
                    // This prevents JARVIS from hearing his own voice
                    const waitTime = data.duration || 3000;
                    console.log(`Waiting ${waitTime}ms for speech to finish...`);
                    
                    setTimeout(() => {
                        isJarvisSpeakingRef.current = false;
                        safeStartRecognition(recognition);
                    }, waitTime);
                    
                } catch (err) {
                    console.error("Groq API Error:", err);
                    isJarvisSpeakingRef.current = false;
                    safeStartRecognition(recognition);
                }
            } else {
                safeStartRecognition(recognition);
            }
        };

        // Start recognition — in Lively Wallpaper, this needs user interaction first
        safeStartRecognition(recognition);

        // If WebView2 blocked it, retry on any user interaction
        const retryOnInteraction = () => {
            if (!isStartedRef.current && recognitionRef.current) {
                safeStartRecognition(recognitionRef.current);
            }
        };
        document.addEventListener('click', retryOnInteraction);
        document.addEventListener('keydown', retryOnInteraction);

        return () => {
            clearInterval(heartbeat);
            document.removeEventListener('click', retryOnInteraction);
            document.removeEventListener('keydown', retryOnInteraction);
            recognition.onend = null;
            isStartedRef.current = null;
            try { recognition.stop(); } catch(e) {}
            window.speechSynthesis.cancel();
        };
    }, [language]);

    // Force re-render when speaking state changes for the indicator
    const [speakingTrigger, setSpeakingTrigger] = useState(0);
    const setSpeaking = (val) => {
        isJarvisSpeakingRef.current = val;
        setSpeakingTrigger(prev => prev + 1);
    };

    return (
        <>
            <TopBar language={language} setLanguage={setLanguage} />
            <RightWidgets isJarvisSpeaking={isJarvisSpeakingRef.current} micActive={!isJarvisSpeakingRef.current} />
            <SystemLog transcript={transcript} history={history} />

            {/* Silent Video Keep-Alive (Hidden) */}
            <video
                ref={keepAliveVideoRef}
                loop
                muted
                playsInline
                style={{ position: 'absolute', width: '1px', height: '1px', opacity: 0, pointerEvents: 'none' }}
                src="data:video/mp4;base64,AAAAIGZ0eXBpc29tAAACAGlzb21pc28yYXZjMW1wNDEAAAAIZnJlZQAACFltZGF0"
            />

            {/* Click-to-Activate overlay for Lively Wallpaper / WebView2 mic permission gate */}
            {needsActivation && (
                <div
                    onClick={async () => {
                        const granted = await requestMicPermission();
                        if (granted && recognitionRef.current && !isStartedRef.current) {
                            safeStartRecognition(recognitionRef.current);
                        }
                    }}
                    style={{
                        position: 'fixed',
                        bottom: '180px',
                        left: '50%',
                        transform: 'translateX(-50%)',
                        background: 'rgba(0, 255, 204, 0.12)',
                        border: '1px solid rgba(0, 255, 204, 0.6)',
                        borderRadius: '10px',
                        padding: '14px 32px',
                        color: '#00ffcc',
                        fontSize: '13px',
                        fontWeight: '600',
                        letterSpacing: '3px',
                        cursor: 'pointer',
                        zIndex: 9999,
                        backdropFilter: 'blur(10px)',
                        boxShadow: '0 0 24px rgba(0,255,204,0.25), inset 0 0 12px rgba(0,255,204,0.05)',
                        animation: 'pulse 1.8s ease-in-out infinite',
                        userSelect: 'none',
                        textShadow: '0 0 10px rgba(0,255,204,0.8)'
                    }}
                >
                    🎤 CLICK TO ACTIVATE MICROPHONE
                </div>
            )}
        </>
    );
};

export default Terminal;
