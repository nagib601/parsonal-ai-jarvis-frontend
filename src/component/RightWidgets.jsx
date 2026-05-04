import React, { useState, useEffect } from 'react';
import DraggableWidget from './DraggableWidget';
import { Sun } from 'lucide-react';

export const RightWidgets = ({ isJarvisSpeaking, micActive }) => {
    const [time, setTime] = useState(new Date());

    useEffect(() => {
        const timer = setInterval(() => setTime(new Date()), 1000);
        return () => clearInterval(timer);
    }, []);

    const indicators = [
        { label: 'SYSTEM ONLINE', active: true },
        { label: 'J.A.R.V.I.S ACTIVE', active: true },
        { label: 'MICROPHONE', active: micActive },
        { label: 'TTS SPEAKING', active: isJarvisSpeaking },
        { label: 'WAKE DETECTED', active: false },
        { label: 'API CONNECTION', active: true }
    ];

    return (
        <>
            <DraggableWidget title="SYSTEM STATUS" position={{ right: '50px', top: '150px' }}>
                <div style={{ minWidth: '220px' }}>
                    {indicators.map((ind, i) => (
                        <div key={i} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '10px', fontSize: '11px', letterSpacing: '1px', fontWeight: 'bold' }}>
                            <span style={{ color: ind.active ? '#00ffcc' : 'rgba(0, 255, 204, 0.3)' }}>{ind.label}</span>
                            <span style={{ 
                                width: '6px', height: '6px', borderRadius: '50%', 
                                background: ind.active ? '#00ffcc' : 'rgba(0, 255, 204, 0.2)',
                                boxShadow: ind.active ? '0 0 8px #00ffcc' : 'none',
                                transition: 'all 0.3s ease'
                            }}></span>
                        </div>
                    ))}
                </div>
            </DraggableWidget>

            <DraggableWidget title="SYSTEM_INFO" position={{ right: '50px', top: '400px' }}>
                <div style={{ minWidth: '220px', textAlign: 'center' }}>
                    <div className="glow-text" style={{ fontSize: '42px', fontWeight: 'bold', margin: '10px 0', letterSpacing: '2px', color: '#00ffcc' }}>
                        {time.toLocaleTimeString('en-US', { hour12: false })}
                    </div>
                    <div style={{ fontSize: '14px', color: 'rgba(0, 255, 204, 0.6)', letterSpacing: '2px', fontWeight: 'bold' }}>
                        {time.toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' }).toUpperCase()}
                    </div>
                    
                    <div style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', gap: '10px', margin: '25px 0' }}>
                        <Sun color="#ffcc00" size={28} />
                        <span style={{ fontSize: '28px', fontWeight: 'bold', color: '#00ffcc' }}>30°C</span>
                        <span style={{ fontSize: '12px', color: 'rgba(0, 255, 204, 0.5)', fontWeight: 'bold' }}>CLEAR</span>
                    </div>

                    <div style={{ display: 'flex', justifyContent: 'space-between', marginTop: '20px', padding: '15px', background: 'rgba(0, 255, 204, 0.05)', borderRadius: '4px', border: '1px solid rgba(0, 255, 204, 0.1)' }}>
                        <div>
                            <div style={{ fontSize: '10px', color: 'rgba(0, 255, 204, 0.5)' }}>UPTIME</div>
                            <div style={{ fontSize: '16px', color: '#00ffcc', fontWeight: 'bold' }}>10h</div>
                        </div>
                        <div>
                            <div style={{ fontSize: '10px', color: 'rgba(0, 255, 204, 0.5)' }}>COMMANDS</div>
                            <div style={{ fontSize: '16px', color: '#00ffcc', fontWeight: 'bold' }}>1</div>
                        </div>
                    </div>
                </div>
            </DraggableWidget>
        </>
    );
};
