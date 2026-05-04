import React from 'react';
import DraggableWidget from './DraggableWidget';

export const BottomGreeting = () => {
    return null;
};

export const SystemLog = ({ transcript, history }) => {
    return (
        <DraggableWidget title="COMMUNICATION_LINK // J.A.R.V.I.S." position={{ right: '40px', bottom: '40px' }}>
            <div style={{
                width: '400px', height: '120px',
                display: 'flex', flexDirection: 'column',
                overflow: 'hidden',
                textAlign: 'left'
            }}>
                <div style={{ flexGrow: 1, overflowY: 'auto', display: 'flex', flexDirection: 'column', justifyContent: 'flex-end', gap: '8px', paddingBottom: '5px' }}>
                    {history.slice(-3).map((msg, idx) => (
                        <div key={idx} style={{ 
                            fontSize: msg.role === 'jarvis' ? '14px' : '13px', 
                            color: msg.role === 'jarvis' ? '#00ffcc' : 'rgba(0, 255, 204, 0.6)', 
                            letterSpacing: '1px',
                            fontWeight: msg.role === 'jarvis' ? 'bold' : 'normal'
                        }}>
                            <span style={{ opacity: 0.5, fontSize: '10px', marginRight: '5px' }}>
                                &gt; {msg.role === 'jarvis' ? 'J.A.R.V.I.S' : 'USER'} :
                            </span>
                            {msg.text}
                        </div>
                    ))}
                    {transcript && (
                        <div style={{ fontSize: '13px', color: 'rgba(0, 255, 204, 0.6)', letterSpacing: '1px', fontStyle: 'italic' }}>
                            <span style={{ opacity: 0.5, fontSize: '10px', marginRight: '5px' }}>&gt; USER :</span>
                            {transcript}
                            <span style={{ animation: 'pulse 1s infinite' }}>_</span>
                        </div>
                    )}
                </div>
            </div>
        </DraggableWidget>
    );
};
