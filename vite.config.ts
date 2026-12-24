import { defineConfig } from 'vite'

export default defineConfig({
  build: {
    license: { fileName: 'THIRD-PARTY.md' },
    rollupOptions: {
      output: {
        manualChunks: {
          pdf: ['pdfjs-dist'],
          math: ['katex'],
          visual: ['prosemirror-view', 'prosemirror-commands', 'prosemirror-history'],
          code: ['codemirror'],
          keymaps: ['@replit/codemirror-emacs', '@replit/codemirror-vim'],
          languages: [
            '@codemirror/lang-cpp',
            '@codemirror/lang-javascript',
            '@codemirror/lang-json',
            '@codemirror/lang-markdown',
            '@codemirror/lang-python',
          ],
          react: ['react', 'react-dom/client'],
          markdown: ['react-markdown', 'remark-gfm', 'remark-math', 'rehype-katex'],
        },
      },
    },
  },
})
