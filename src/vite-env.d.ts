/// <reference types="vite/client" />

declare module '*.webp' {
  const source: string
  export default source
}

declare module '*.jpg' {
  const source: string
  export default source
}

declare module 'onnxruntime-web' {
  export const env: {
    wasm: {
      wasmPaths: string
      numThreads: number
    }
  }
}
