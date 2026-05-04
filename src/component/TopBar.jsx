import React, { useState, useRef } from 'react';

const TopBar = ({ language, setLanguage }) => {
    const [settingsOpen, setSettingsOpen] = useState(false);

    const handleColorChange = (e) => {
        window.dispatchEvent(new CustomEvent('blob-color-change', { detail: { color: e.target.value } }));
    };

    const handleSizeChange = (e) => {
        const val = parseInt(e.target.value);
        document.getElementById('blob-size-label').textContent = val;
        window.dispatchEvent(new CustomEvent('blob-size-change', { detail: { size: val } }));
    };

    const handleSensitivityChange = (e) => {
        const val = parseFloat(e.target.value);
        document.getElementById('blob-sens-label').textContent = val.toFixed(1);
        window.dispatchEvent(new CustomEvent('blob-sensitivity-change', { detail: { sensitivity: val } }));
    };

    return (
        <>
            {/* Navbar - শুধু SETTINGS */}
            <div style={{
                position: 'absolute', top: 0, left: 0, width: '100%',
                display: 'flex', justifyContent: 'flex-end', alignItems: 'center',
                padding: '20px 40px', zIndex: 20, boxSizing: 'border-box',
                pointerEvents: 'none'
            }}>
                <h1 className="glow-text" style={{
                    position: 'absolute', left: '50%', transform: 'translateX(-50%)',
                    margin: 0, letterSpacing: '8px', fontSize: '32px', color: '#00ffcc',
                    pointerEvents: 'none'
                }}>J.A.R.V.I.S.</h1>

                <span
                    id="nav-settings"
                    onClick={() => setSettingsOpen(o => !o)}
                    style={{
                        cursor: 'pointer',
                        color: settingsOpen ? '#00ffcc' : 'rgba(0, 255, 204, 0.6)',
                        fontSize: '14px',
                        letterSpacing: '2px',
                        fontWeight: 'bold',
                        textShadow: settingsOpen ? '0 0 12px #00ffcc' : 'none',
                        transition: 'all 0.3s ease',
                        userSelect: 'none',
                        pointerEvents: 'auto'
                    }}
                >
                    SETTINGS
                </span>
            </div>

            {/* Settings Panel */}
            {settingsOpen && (
                <div style={{
                    position: 'absolute',
                    top: '64px',
                    right: '32px',
                    zIndex: 100,
                    background: 'rgba(0, 8, 16, 0.95)',
                    border: '1px solid rgba(0, 255, 204, 0.25)',
                    borderRadius: '10px',
                    padding: '22px 20px',
                    width: '220px',
                    boxShadow: '0 0 30px rgba(0, 255, 204, 0.10)',
                    fontFamily: '"Geist Mono", monospace',
                    backdropFilter: 'blur(16px)',
                    pointerEvents: 'auto'
                }}>

                    {/* COLOR */}
                    <div style={{ marginBottom: '20px' }}>
                        <label style={{ color: 'rgba(0,255,204,0.7)', fontSize: '10px', letterSpacing: '2px', display: 'block', marginBottom: '8px' }}>
                            COLOR
                        </label>
                        <input
                            id="blob-color-picker"
                            type="color"
                            defaultValue="#00ffcc"
                            onChange={handleColorChange}
                            style={{
                                width: '100%',
                                height: '36px',
                                border: '1px solid rgba(0,255,204,0.2)',
                                borderRadius: '6px',
                                cursor: 'pointer',
                                background: 'none',
                                padding: '2px'
                            }}
                        />
                    </div>

                    {/* SIZE */}
                    <div style={{ marginBottom: '20px' }}>
                        <label style={{ color: 'rgba(0,255,204,0.7)', fontSize: '10px', letterSpacing: '2px', display: 'block', marginBottom: '8px' }}>
                            SIZE: <span id="blob-size-label">500</span> PX
                        </label>
                        <input
                            id="blob-size-slider"
                            type="range"
                            min={100}
                            max={1000}
                            defaultValue={500}
                            onChange={handleSizeChange}
                            style={{ width: '100%', accentColor: '#00ffcc', cursor: 'pointer' }}
                        />
                    </div>

                    {/* SENSITIVITY */}
                    <div>
                        <label style={{ color: 'rgba(0,255,204,0.7)', fontSize: '10px', letterSpacing: '2px', display: 'block', marginBottom: '8px' }}>
                            SENSITIVITY: <span id="blob-sens-label">1.0</span>X
                        </label>
                        <input
                            id="blob-sens-slider"
                            type="range"
                            min={0.1}
                            max={3.0}
                            step={0.1}
                            defaultValue={1.0}
                            onChange={handleSensitivityChange}
                            style={{ width: '100%', accentColor: '#ff4444', cursor: 'pointer' }}
                        />
                    </div>

                </div>
            )}
        </>
    );
};

export default TopBar;
