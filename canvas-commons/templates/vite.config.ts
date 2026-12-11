import canvasCommons from '@canvas-commons/vite-plugin';
import webcodecs from '@canvas-commons/webcodecs';
import {defineConfig} from 'vite';

export default defineConfig({
  plugins: [canvasCommons({project: './src/project.ts'}), webcodecs()],
});
