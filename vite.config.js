import glsl from 'vite-plugin-glsl'
import react from '@vitejs/plugin-react'

const isCodeSandbox = 'SANDBOX_URL' in process.env || 'CODESANDBOX_HOST' in process.env

export default {
    root: 'src/',
    publicDir: '../static/',
    base: '/isometric-room-builder/',
    server:
    {
        host: true,
        open: !isCodeSandbox // Open if it's not a CodeSandbox
    },
    build:
    {
        outDir: '../dist',
        emptyOutDir: true,
        sourcemap: true,
        // three.js alone is ~700 kB minified (~180 kB gzip) and can't be split further;
        // the limit covers it, every other chunk stays well below 500 kB
        chunkSizeWarningLimit: 800,
        rolldownOptions:
        {
            output:
            {
                // Vendor chunks change far less often than app code, so browsers keep them cached
                codeSplitting:
                {
                    groups:
                    [
                        { name: 'three', test: /node_modules[\\/]three[\\/]/, priority: 4 },
                        { name: 'r3f', test: /node_modules[\\/](@react-three|three-stdlib|three-mesh-bvh|@monogrid|camera-controls|maath|meshline|troika|stats-gl|suspend-react|its-fine|zustand)/, priority: 3 },
                        { name: 'react', test: /node_modules[\\/](react|react-dom|scheduler)[\\/]/, priority: 2 },
                        { name: 'vendor', test: /node_modules/, priority: 1 },
                    ],
                },
            },
        },
    },
    plugins:
    [
        glsl(),
        react(),
    ],
}