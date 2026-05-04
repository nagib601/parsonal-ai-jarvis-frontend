import React from 'react';
import { motion } from 'framer-motion';

const DraggableWidget = ({ children, title, position }) => {
    return (
        <motion.div
            drag
            dragMomentum={false}
            className="sci-fi-panel"
            style={{ position: 'absolute', zIndex: 10, ...position }}
        >
            <div style={{ fontSize: '10px', color: '#00ffcc', marginBottom: '10px', display: 'flex', alignItems: 'center', gap: '8px', cursor: 'grab', borderBottom: '1px solid rgba(0, 255, 204, 0.2)', paddingBottom: '8px' }}>
                <span style={{width: '6px', height: '6px', background: '#00ffcc', borderRadius: '50%', display: 'inline-block', boxShadow: '0 0 8px #00ffcc'}}></span>
                {title.toUpperCase()}
            </div>
            {children}
        </motion.div>
    );
};

export default DraggableWidget;
