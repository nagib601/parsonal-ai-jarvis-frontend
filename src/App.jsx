import { useState, useEffect } from 'react'
import './index.css'
import defaultBg from './assets/image/background2.png'
import AudioReactiveBlob from './component/blob.jsx'
import Terminal from './component/Terminal.jsx'
import { LeftWidgets } from './component/LeftWidgets.jsx'

function App() {
  const [bgImage, setBgImage] = useState(defaultBg);

  useEffect(() => {
    const handleBgChange = (e) => {
      setBgImage(e.detail.url);
    };
    window.addEventListener('bg-image-change', handleBgChange);
    return () => window.removeEventListener('bg-image-change', handleBgChange);
  }, []);

  return (
    <div
      style={{
        backgroundImage: `url(${bgImage})`,
        backgroundSize: 'cover',
        backgroundPosition: 'center',
        backgroundRepeat: 'no-repeat',
        width: '100%',
        height: '100%',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        position: 'relative'
      }}
    >
      <AudioReactiveBlob />
      <LeftWidgets />
      <Terminal />
    </div>
  )
}

export default App
