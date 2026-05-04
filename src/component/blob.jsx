import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { motion } from 'framer-motion';

const AudioReactiveBlob = () => {
    const containerRef = useRef(null);
    const sceneRef = useRef(null);
    const rendererRef = useRef(null);
    const audioContextRef = useRef(null);
    const analyzerRef = useRef(null);
    const dataArrayRef = useRef(null);
    const audioPermissionRef = useRef(false);
    const plasmaMatRef = useRef(null);
    const particlesRef = useRef(null);
    const [blobSize, setBlobSize] = useState(500); // px size of blob container
    const sensitivityRef = useRef(1.0); // how strongly audio affects the blob

    // GLSL Noise Functions
    const noiseFunctions = `
    vec3 mod289(vec3 x) { return x - floor(x * (1.0 / 289.0)) * 289.0; }
    vec4 mod289(vec4 x) { return x - floor(x * (1.0 / 289.0)) * 289.0; }
    vec4 permute(vec4 x) { return mod289(((x*34.0)+1.0)*x); }
    vec4 taylorInvSqrt(vec4 r) { return 1.79284291400159 - 0.85373472095314 * r; }

    float snoise(vec3 v) {
        const vec2  C = vec2(1.0/6.0, 1.0/3.0) ;
        const vec4  D = vec4(0.0, 0.5, 1.0, 2.0);
        vec3 i  = floor(v + dot(v, C.yyy) );
        vec3 x0 = v - i + dot(i, C.xxx) ;
        vec3 g = step(x0.yzx, x0.xyz);
        vec3 l = 1.0 - g;
        vec3 i1 = min( g.xyz, l.zxy );
        vec3 i2 = max( g.xyz, l.zxy );
        vec3 x1 = x0 - i1 + C.xxx;
        vec3 x2 = x0 - i2 + C.yyy;
        vec3 x3 = x0 - D.yyy;
        i = mod289(i);
        vec4 p = permute( permute( permute(
                    i.z + vec4(0.0, i1.z, i2.z, 1.0 ))
                + i.y + vec4(0.0, i1.y, i2.y, 1.0 ))
                + i.x + vec4(0.0, i1.x, i2.x, 1.0 ));
        float n_ = 0.142857142857;
        vec3  ns = n_ * D.wyz - D.xzx;
        vec4 j = p - 49.0 * floor(p * ns.z * ns.z);
        vec4 x_ = floor(j * ns.z);
        vec4 y_ = floor(j - 7.0 * x_ );
        vec4 x = x_ *ns.x + ns.yyyy;
        vec4 y = y_ *ns.x + ns.yyyy;
        vec4 h = 1.0 - abs(x) - abs(y);
        vec4 b0 = vec4( x.xy, y.xy );
        vec4 b1 = vec4( x.zw, y.zw );
        vec4 s0 = floor(b0)*2.0 + 1.0;
        vec4 s1 = floor(b1)*2.0 + 1.0;
        vec4 sh = -step(h, vec4(0.0));
        vec4 a0 = b0.xzyw + s0.xzyw*sh.xxyy ;
        vec4 a1 = b1.xzyw + s1.xzyw*sh.zzww ;
        vec3 p0 = vec3(a0.xy,h.x);
        vec3 p1 = vec3(a0.zw,h.y);
        vec3 p2 = vec3(a1.xy,h.z);
        vec3 p3 = vec3(a1.zw,h.w);
        vec4 norm = taylorInvSqrt(vec4(dot(p0,p0), dot(p1,p1), dot(p2, p2), dot(p3,p3)));
        p0 *= norm.x; p1 *= norm.y; p2 *= norm.z; p3 *= norm.w;
        vec4 m = max(0.6 - vec4(dot(x0,x0), dot(x1,x1), dot(x2,x2), dot(x3,x3)), 0.0);
        m = m * m;
        return 42.0 * dot( m*m, vec4( dot(p0,x0), dot(p1,x1), dot(p2,x2), dot(p3,x3) ) );
    }

    float fbm(vec3 p) {
        float total = 0.0;
        float amplitude = 0.5;
        float frequency = 1.0;
        for (int i = 0; i < 3; i++) { 
            total += snoise(p * frequency) * amplitude;
            amplitude *= 0.5;
            frequency *= 2.0;
        }
        return total;
    }
  `;

    // Initialize microphone and audio analyzer
    // Accepts an optional pre-existing MediaStream (shared from Terminal.jsx)
    const initAudio = async (existingStream = null) => {
        // Don't re-init if already working
        if (audioPermissionRef.current && analyzerRef.current) return;
        try {
            const stream = existingStream || await navigator.mediaDevices.getUserMedia({ audio: true });
            const audioContext = new (window.AudioContext || window.webkitAudioContext)();
            const source = audioContext.createMediaStreamSource(stream);
            const analyzer = audioContext.createAnalyser();
            analyzer.fftSize = 256;
            analyzer.smoothingTimeConstant = 0.8;
            source.connect(analyzer);

            audioContextRef.current = audioContext;
            analyzerRef.current = analyzer;
            dataArrayRef.current = new Uint8Array(analyzer.frequencyBinCount);
            audioPermissionRef.current = true;
            console.log('Blob audio analyzer initialized ✓');

            // Resume AudioContext if suspended (WebView2 autoplay policy)
            if (audioContext.state === 'suspended') {
                audioContext.resume().catch(() => {});
                const resumeAudio = () => {
                    audioContext.resume();
                    document.removeEventListener('click', resumeAudio);
                    document.removeEventListener('touchstart', resumeAudio);
                };
                document.addEventListener('click', resumeAudio);
                document.addEventListener('touchstart', resumeAudio);
            }
        } catch (err) {
            console.warn('Blob audio init failed (will retry on mic grant):', err);
            audioPermissionRef.current = false;
        }
    };

    // Initialize Three.js scene
    const initScene = () => {
        const container = containerRef.current;
        const width = container.clientWidth;
        const height = container.clientHeight;

        // Scene setup
        const scene = new THREE.Scene();
        // Background removed to make it transparent

        const camera = new THREE.PerspectiveCamera(45, window.innerWidth / window.innerHeight, 0.1, 100);
        camera.position.z = 6.0; // Make the blob small again

        const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
        renderer.setSize(width, height);
        renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
        renderer.toneMapping = THREE.ACESFilmicToneMapping;
        renderer.toneMappingExposure = 0.9;
        container.appendChild(renderer.domElement);

        const mainGroup = new THREE.Group();
        // Removed vertical offset to ensure perfect center alignment
        scene.add(mainGroup);

        // Lights
        const pointLight = new THREE.PointLight(0x0088ff, 2.0, 10);
        mainGroup.add(pointLight);

        // Shell (outer glass layer)
        const shellGeo = new THREE.SphereGeometry(1.0, 64, 64);
        const shellShader = {
            vertexShader: `
        uniform float uTime;
        uniform float uAudioScale;
        varying vec3 vNormal;
        varying vec3 vViewPosition;
        ${noiseFunctions}
        void main() {
          vec3 pos = position;
          float deformation = max(0.0, uAudioScale - 0.52);
          float noise = snoise(pos * 1.5 + uTime * 0.5) * 0.4 * deformation;
          pos += normal * noise;
          vNormal = normalize(normalMatrix * normal);
          vec4 mvPosition = modelViewMatrix * vec4(pos, 1.0);
          vViewPosition = -mvPosition.xyz;
          gl_Position = projectionMatrix * mvPosition;
        }
      `,
            fragmentShader: `
        varying vec3 vNormal;
        varying vec3 vViewPosition;
        uniform vec3 uColor;
        uniform float uOpacity;
        
        void main() {
          float fresnel = pow(1.0 - dot(normalize(vNormal), normalize(vViewPosition)), 2.5);
          gl_FragColor = vec4(uColor, fresnel * uOpacity);
        }
      `
        };

        const shellBackMat = new THREE.ShaderMaterial({
            vertexShader: shellShader.vertexShader,
            fragmentShader: shellShader.fragmentShader,
            uniforms: {
                uColor: { value: new THREE.Color(0x003322) },
                uOpacity: { value: 0.7 },
                uTime: { value: 0 },
                uAudioScale: { value: 1.0 }
            },
            transparent: true,
            blending: THREE.AdditiveBlending,
            side: THREE.BackSide,
            depthWrite: false
        });

        const shellFrontMat = new THREE.ShaderMaterial({
            vertexShader: shellShader.vertexShader,
            fragmentShader: shellShader.fragmentShader,
            uniforms: {
                uColor: { value: new THREE.Color(0x00ffcc) },
                uOpacity: { value: 0.8 },
                uTime: { value: 0 },
                uAudioScale: { value: 1.0 }
            },
            transparent: true,
            blending: THREE.AdditiveBlending,
            side: THREE.FrontSide,
            depthWrite: false
        });

        mainGroup.add(new THREE.Mesh(shellGeo, shellBackMat));
        mainGroup.add(new THREE.Mesh(shellGeo, shellFrontMat));

        // Plasma (animated gas core)
        const plasmaGeo = new THREE.SphereGeometry(0.998, 128, 128);
        const plasmaMat = new THREE.ShaderMaterial({
            uniforms: {
                uTime: { value: 0 },
                uScale: { value: 0.2 },
                uBrightness: { value: 0.8 },
                uThreshold: { value: 0.15 },
                uColorDeep: { value: new THREE.Color(0x003322) },
                uColorMid: { value: new THREE.Color(0x00aa88) },
                uColorBright: { value: new THREE.Color(0x00ffcc) },
                uAudioScale: { value: 1.0 }
            },
            vertexShader: `
        uniform float uTime;
        uniform float uAudioScale;
        varying vec3 vPosition;
        varying vec3 vNormal;
        varying vec3 vViewPosition;
        ${noiseFunctions}

        void main() {
          vec3 pos = position;
          float deformation = max(0.0, uAudioScale - 0.52);
          float noise = snoise(pos * 2.0 + uTime * 0.4) * 0.5 * deformation;
          pos += normal * noise;
          
          vPosition = pos;
          vNormal = normalize(normalMatrix * normal);
          vec4 mvPosition = modelViewMatrix * vec4(pos, 1.0);
          vViewPosition = -mvPosition.xyz;
          gl_Position = projectionMatrix * mvPosition;
        }
      `,
            fragmentShader: `
        uniform float uTime;
        uniform float uScale;
        uniform float uBrightness;
        uniform float uThreshold;
        uniform vec3 uColorDeep;
        uniform vec3 uColorMid;
        uniform vec3 uColorBright;
        uniform float uAudioScale;

        varying vec3 vPosition;
        varying vec3 vNormal;
        varying vec3 vViewPosition;
        
        ${noiseFunctions}

        void main() {
          vec3 p = vPosition * uScale; 
          
          vec3 q = vec3(
            fbm(p + vec3(0.0, uTime * 0.05, 0.0)),
            fbm(p + vec3(5.2, 1.3, 2.8) + uTime * 0.05),
            fbm(p + vec3(2.2, 8.4, 0.5) - uTime * 0.02)
          );
          
          float density = fbm(p + 2.0 * q);
          float t = (density + 0.4) * 0.8;
          float alpha = smoothstep(uThreshold, 0.7, t * uAudioScale);

          vec3 cWhite = vec3(1.0, 1.0, 1.0);
          
          vec3 color = mix(uColorDeep, uColorMid, smoothstep(uThreshold, 0.5, t));
          color = mix(color, uColorBright, smoothstep(0.5, 0.8, t));
          color = mix(color, cWhite, smoothstep(0.8, 1.0, t));

          float facing = dot(normalize(vNormal), normalize(vViewPosition));
          float depthFactor = (facing + 1.0) * 0.5;
          float finalAlpha = alpha * (0.02 + 0.98 * depthFactor);
          
          gl_FragColor = vec4(color * uBrightness, finalAlpha);
        }
      `,
            transparent: true,
            blending: THREE.AdditiveBlending,
            side: THREE.DoubleSide,
            depthWrite: false
        });

        const plasmaMesh = new THREE.Mesh(plasmaGeo, plasmaMat);
        mainGroup.add(plasmaMesh);

        // Particles
        const pCount = 600;
        const pPos = new Float32Array(pCount * 3);
        const pSizes = new Float32Array(pCount);
        const sphereRadius = 0.95;

        for (let i = 0; i < pCount; i++) {
            const r = sphereRadius * Math.cbrt(Math.random());
            const theta = Math.random() * Math.PI * 2;
            const phi = Math.acos(2 * Math.random() - 1);

            pPos[i * 3] = r * Math.sin(phi) * Math.cos(theta);
            pPos[i * 3 + 1] = r * Math.sin(phi) * Math.sin(theta);
            pPos[i * 3 + 2] = r * Math.cos(phi);

            pSizes[i] = Math.random();
        }

        const pGeo = new THREE.BufferGeometry();
        pGeo.setAttribute('position', new THREE.BufferAttribute(pPos, 3));
        pGeo.setAttribute('aSize', new THREE.BufferAttribute(pSizes, 1));

        const pMat = new THREE.ShaderMaterial({
            uniforms: {
                uTime: { value: 0 },
                uColor: { value: new THREE.Color(0xffffff) },
                uAudioScale: { value: 1.0 }
            },
            vertexShader: `
        uniform float uTime;
        uniform float uAudioScale;
        attribute float aSize;
        varying float vAlpha;
        
        void main() {
          vec3 pos = position;
          pos.y += sin(uTime * 0.2 + pos.x) * 0.02 * uAudioScale;
          pos.x += cos(uTime * 0.15 + pos.z) * 0.02 * uAudioScale;

          vec4 mvPosition = modelViewMatrix * vec4(pos, 1.0);
          gl_Position = projectionMatrix * mvPosition;
          
          float baseSize = 8.0 * aSize + 4.0;
          gl_PointSize = (baseSize * uAudioScale) * (1.0 / -mvPosition.z);
          
          vAlpha = 0.8 + 0.2 * sin(uTime + aSize * 10.0);
        }
      `,
            fragmentShader: `
        uniform vec3 uColor;
        varying float vAlpha;
        void main() {
          vec2 uv = gl_PointCoord - vec2(0.5);
          float dist = length(uv);
          if(dist > 0.5) discard;
          
          float glow = 1.0 - (dist * 2.0);
          glow = pow(glow, 1.8);
          
          gl_FragColor = vec4(uColor, glow * vAlpha);
        }
      `,
            transparent: true,
            blending: THREE.AdditiveBlending,
            depthWrite: false
        });

        const particles = new THREE.Points(pGeo, pMat);
        mainGroup.add(particles);

        // Store references
        sceneRef.current = { scene, camera, renderer, mainGroup, plasmaMesh, shellBackMat, shellFrontMat };
        plasmaMatRef.current = plasmaMat;
        particlesRef.current = { mesh: particles, material: pMat };
        rendererRef.current = renderer;

        // Handle resize
        const handleResize = () => {
            const newWidth = container.clientWidth;
            const newHeight = container.clientHeight;
            camera.aspect = newWidth / newHeight;
            camera.updateProjectionMatrix();
            renderer.setSize(newWidth, newHeight);
        };

        window.addEventListener('resize', handleResize);

        // Animation loop
        const startTime = performance.now();

        const animate = () => {
            requestAnimationFrame(animate);
            const t = (performance.now() - startTime) / 1000;

            // Get audio frequency data
            if (analyzerRef.current && dataArrayRef.current) {
                analyzerRef.current.getByteFrequencyData(dataArrayRef.current);
                const dataArray = dataArrayRef.current;
                let sum = 0;
                for (let i = 0; i < dataArray.length; i++) {
                    sum += dataArray[i];
                }
                const average = sum / dataArray.length / 255;
                // sensitivity controls how much audio affects blob reactivity
                const audioScale = 0.5 + average * 1.5 * sensitivityRef.current;

                plasmaMatRef.current.uniforms.uAudioScale.value = audioScale;
                particlesRef.current.material.uniforms.uAudioScale.value = audioScale;
                sceneRef.current.shellBackMat.uniforms.uAudioScale.value = audioScale;
                sceneRef.current.shellFrontMat.uniforms.uAudioScale.value = audioScale;
            }

            plasmaMatRef.current.uniforms.uTime.value = t * 1.2;
            particlesRef.current.material.uniforms.uTime.value = t;
            sceneRef.current.shellBackMat.uniforms.uTime.value = t;
            sceneRef.current.shellFrontMat.uniforms.uTime.value = t;

            sceneRef.current.plasmaMesh.rotation.y = t * 0.08;
            sceneRef.current.mainGroup.rotation.x += 0.0005;
            sceneRef.current.mainGroup.rotation.y += 0.001;

            renderer.render(scene, camera);
        };

        animate();

        return () => {
            window.removeEventListener('resize', handleResize);
            container.removeChild(renderer.domElement);
        };
    };

    useEffect(() => {
        if (!containerRef.current) return;
        const cleanup = initScene();

        // Try audio immediately — works in browser where permission is cached
        initAudio();

        // In Lively Wallpaper/WebView2, mic permission arrives AFTER mount.
        // Terminal.jsx dispatches 'mic-permission-granted' with the open stream.
        // We re-init using that stream so the blob reacts to voice instantly.
        const onMicGranted = (e) => {
            const stream = e.detail?.stream || null;
            console.log('Blob received mic-permission-granted event, re-initing audio...');
            // Reset so initAudio runs fresh
            audioPermissionRef.current = false;
            analyzerRef.current = null;
            initAudio(stream);
        };
        window.addEventListener('mic-permission-granted', onMicGranted);

        return () => {
            window.removeEventListener('mic-permission-granted', onMicGranted);
            if (typeof cleanup === 'function') cleanup();
        };
    }, []);

    // Listen for blob color changes from settings panel
    useEffect(() => {
        const handleColorChange = (e) => {
            const hex = e.detail.color;
            const color = new THREE.Color(hex);
            // Make darker variant for deep/back
            const darkColor = new THREE.Color(
                color.r * 0.15,
                color.g * 0.15,
                color.b * 0.15
            );
            const midColor = new THREE.Color(
                color.r * 0.6,
                color.g * 0.6,
                color.b * 0.6
            );
            if (plasmaMatRef.current) {
                plasmaMatRef.current.uniforms.uColorBright.value = color;
                plasmaMatRef.current.uniforms.uColorMid.value = midColor;
                plasmaMatRef.current.uniforms.uColorDeep.value = darkColor;
            }
            if (sceneRef.current) {
                sceneRef.current.shellFrontMat.uniforms.uColor.value = color;
                sceneRef.current.shellBackMat.uniforms.uColor.value = darkColor;
            }
        };
        window.addEventListener('blob-color-change', handleColorChange);
        return () => window.removeEventListener('blob-color-change', handleColorChange);
    }, []);

    // Listen for blob size changes from settings panel
    useEffect(() => {
        const handleSizeChange = (e) => {
            setBlobSize(e.detail.size);
        };
        window.addEventListener('blob-size-change', handleSizeChange);
        return () => window.removeEventListener('blob-size-change', handleSizeChange);
    }, []);

    // Resize Three.js renderer when blob size changes
    useEffect(() => {
        if (rendererRef.current && sceneRef.current) {
            rendererRef.current.setSize(blobSize, blobSize);
            sceneRef.current.camera.aspect = 1;
            sceneRef.current.camera.updateProjectionMatrix();
        }
    }, [blobSize]);

    // Listen for sensitivity changes from settings panel
    useEffect(() => {
        const handleSensChange = (e) => {
            sensitivityRef.current = e.detail.sensitivity;
        };
        window.addEventListener('blob-sensitivity-change', handleSensChange);
        return () => window.removeEventListener('blob-sensitivity-change', handleSensChange);
    }, []);

    return (
        <div style={styles.wrapper}>
            {/* Draggable blob wrapper */}
            <motion.div
                drag
                dragMomentum={false}
                dragElastic={0}
                whileDrag={{ cursor: 'grabbing' }}
                style={{
                    position: 'absolute',
                    left: '50%',
                    top: '50%',
                    marginLeft: -blobSize / 2,
                    marginTop: -blobSize / 2,
                    width: blobSize,
                    height: blobSize,
                    cursor: 'grab',
                    zIndex: 5
                }}
            >
                <div
                    ref={containerRef}
                    style={{ width: '100%', height: '100%' }}
                />
            </motion.div>
        </div>
    );
};

const styles = {
    wrapper: {
        position: 'relative',
        width: '100%',
        height: '100vh',
        overflow: 'hidden',
        fontFamily: '"Geist Mono", monospace',
        background: 'transparent'
    },
    container: {
        width: '100%',
        height: '100%'
    },
    controlPanel: {
        position: 'absolute',
        top: '20px',
        left: '20px',
        color: '#00ff88',
        zIndex: 10,
        textShadow: '0 0 10px rgba(0, 255, 136, 0.5)'
    },
    title: {
        margin: '0 0 10px 0',
        fontSize: '24px',
        fontWeight: '600',
        letterSpacing: '2px'
    },
    status: {
        margin: '0 0 15px 0',
        fontSize: '14px',
        opacity: 0.8
    },
    button: {
        padding: '10px 20px',
        fontSize: '14px',
        fontWeight: '600',
        color: '#000',
        background: '#00ff88',
        border: 'none',
        borderRadius: '4px',
        cursor: 'pointer',
        transition: 'all 0.3s ease',
        boxShadow: '0 0 20px rgba(0, 255, 136, 0.4)',
        letterSpacing: '1px'
    },
    indicator: {
        display: 'flex',
        alignItems: 'center',
        gap: '8px',
        fontSize: '14px',
        marginTop: '15px'
    },
    pulse: {
        display: 'inline-block',
        width: '8px',
        height: '8px',
        background: '#00ff88',
        borderRadius: '50%',
        animation: 'pulse 1.5s ease-in-out infinite',
        boxShadow: '0 0 10px rgba(0, 255, 136, 0.8)'
    }
};

// Add animation keyframes
const styleSheet = document.createElement('style');
styleSheet.textContent = `
  @keyframes pulse {
    0%, 100% { opacity: 1; }
    50% { opacity: 0.4; }
  }
  
  button:hover {
    transform: scale(1.05);
    box-shadow: 0 0 30px rgba(0, 255, 136, 0.6) !important;
  }
  
  button:active {
    transform: scale(0.98);
  }
`;
document.head.appendChild(styleSheet);

export default AudioReactiveBlob;