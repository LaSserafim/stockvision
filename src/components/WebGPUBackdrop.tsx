import { useEffect, useRef } from 'react';

interface MinimalGPUCanvasContext {
  configure(config: { device: MinimalGPUDevice; format: string; alphaMode?: string }): void;
  getCurrentTexture(): { createView(): unknown };
}

interface MinimalGPUDevice {
  createShaderModule(desc: { code: string }): unknown;
  createRenderPipeline(desc: unknown): { getBindGroupLayout(index: number): unknown };
  createBuffer(desc: { size: number; usage: number }): unknown;
  createBindGroup(desc: unknown): unknown;
  createCommandEncoder(): {
    beginRenderPass(desc: unknown): {
      setPipeline(p: unknown): void;
      setBindGroup(index: number, bg: unknown): void;
      draw(vertexCount: number): void;
      end(): void;
    };
    finish(): unknown;
  };
  queue: {
    writeBuffer(buffer: unknown, offset: number, data: ArrayBufferView): void;
    submit(cmds: unknown[]): void;
  };
}

interface MinimalGPU {
  requestAdapter(): Promise<{ requestDevice(): Promise<MinimalGPUDevice> } | null>;
  getPreferredCanvasFormat(): string;
}

const GPU_BUFFER_USAGE_UNIFORM = 0x0040;
const GPU_BUFFER_USAGE_COPY_DST = 0x0008;

const WGSL_SHADER = /* wgsl */ `
struct Uniforms {
  time: f32,
  aspect: f32,
  pad0: f32,
  pad1: f32,
};

@group(0) @binding(0) var<uniform> u: Uniforms;

struct VertexOut {
  @builtin(position) pos: vec4<f32>,
  @location(0) uv: vec2<f32>,
};

@vertex
fn vs_main(@builtin(vertex_index) idx: u32) -> VertexOut {
  var positions = array<vec2<f32>, 3>(
    vec2<f32>(-1.0, -3.0),
    vec2<f32>(3.0, 1.0),
    vec2<f32>(-1.0, 1.0)
  );
  let p = positions[idx];
  var out: VertexOut;
  out.pos = vec4<f32>(p, 0.0, 1.0);
  out.uv = p * 0.5 + vec2<f32>(0.5, 0.5);
  return out;
}

@fragment
fn fs_main(in: VertexOut) -> @location(0) vec4<f32> {
  let uv = in.uv;
  let t = u.time * 0.18;

  // Dual slow-moving market waves (emerald upward drift and crimson stress wave)
  let wave1 = sin(uv.x * 4.2 + t) * 0.08 + cos(uv.x * 2.1 - t * 0.7) * 0.05 + 0.58;
  let wave2 = sin(uv.x * 3.4 - t * 0.85 + 1.5) * 0.09 + cos(uv.x * 5.2 + t * 0.4) * 0.04 + 0.36;

  let d1 = abs(uv.y - wave1);
  let d2 = abs(uv.y - wave2);

  let emeraldGlow = exp(-d1 * 11.0) * 0.14 + exp(-d1 * 38.0) * 0.08;
  let crimsonGlow = exp(-d2 * 10.0) * 0.11 + exp(-d2 * 36.0) * 0.06;

  // Subtle ambient vignette over deep obsidian base
  let centerDist = length((uv - vec2<f32>(0.5, 0.42)) * vec2<f32>(u.aspect, 1.0));
  let vignette = clamp(1.0 - centerDist * 0.42, 0.4, 1.0);

  let base = vec3<f32>(0.022, 0.026, 0.035) * vignette;
  let emerald = vec3<f32>(0.06, 0.72, 0.50) * emeraldGlow;
  let crimson = vec3<f32>(0.88, 0.24, 0.26) * crimsonGlow;

  let color = base + emerald + crimson;
  return vec4<f32>(color, 1.0);
}
`;

export function WebGPUBackdrop() {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const prefersReduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    let disposed = false;
    let rafId = 0;

    const resize = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
      canvas.width = Math.max(1, Math.floor(window.innerWidth * dpr));
      canvas.height = Math.max(1, Math.floor(window.innerHeight * dpr));
    };
    resize();
    window.addEventListener('resize', resize);

    const startCanvas2DFallback = () => {
      const ctx = canvas.getContext('2d');
      if (!ctx) return;
      let start = performance.now();

      const draw = (now: number) => {
        if (disposed) return;
        const t = prefersReduced ? 0 : (now - start) * 0.00025;
        const w = canvas.width;
        const h = canvas.height;

        ctx.fillStyle = '#06080b';
        ctx.fillRect(0, 0, w, h);

        // Soft emerald upward wave
        const g1 = ctx.createRadialGradient(
          w * (0.3 + Math.sin(t) * 0.06),
          h * 0.35,
          20,
          w * 0.35,
          h * 0.38,
          w * 0.55
        );
        g1.addColorStop(0, 'rgba(16, 185, 129, 0.13)');
        g1.addColorStop(1, 'rgba(6, 8, 11, 0)');
        ctx.fillStyle = g1;
        ctx.fillRect(0, 0, w, h);

        // Soft crimson wave
        const g2 = ctx.createRadialGradient(
          w * (0.72 + Math.cos(t * 0.8) * 0.06),
          h * 0.65,
          20,
          w * 0.68,
          h * 0.62,
          w * 0.5
        );
        g2.addColorStop(0, 'rgba(239, 68, 68, 0.10)');
        g2.addColorStop(1, 'rgba(6, 8, 11, 0)');
        ctx.fillStyle = g2;
        ctx.fillRect(0, 0, w, h);

        if (!prefersReduced) {
          rafId = requestAnimationFrame(draw);
        }
      };
      rafId = requestAnimationFrame(draw);
    };

    const initWebGPU = async () => {
      const navGpu = (navigator as Navigator & { gpu?: MinimalGPU }).gpu;
      if (!navGpu) {
        startCanvas2DFallback();
        return;
      }

      try {
        const adapter = await navGpu.requestAdapter();
        if (!adapter || disposed) {
          startCanvas2DFallback();
          return;
        }
        const device = await adapter.requestDevice();
        if (disposed) return;

        const context = canvas.getContext('webgpu') as unknown as MinimalGPUCanvasContext | null;
        if (!context) {
          startCanvas2DFallback();
          return;
        }

        const format = navGpu.getPreferredCanvasFormat();
        context.configure({ device, format, alphaMode: 'opaque' });

        const shaderModule = device.createShaderModule({ code: WGSL_SHADER });
        const pipeline = device.createRenderPipeline({
          layout: 'auto',
          vertex: { module: shaderModule, entryPoint: 'vs_main' },
          fragment: {
            module: shaderModule,
            entryPoint: 'fs_main',
            targets: [{ format }],
          },
          primitive: { topology: 'triangle-list' },
        });

        const uniformBuffer = device.createBuffer({
          size: 16,
          usage: GPU_BUFFER_USAGE_UNIFORM | GPU_BUFFER_USAGE_COPY_DST,
        });

        const bindGroup = device.createBindGroup({
          layout: pipeline.getBindGroupLayout(0),
          entries: [{ binding: 0, resource: { buffer: uniformBuffer } }],
        });

        const uniformData = new Float32Array(4);
        const start = performance.now();

        const render = (now: number) => {
          if (disposed) return;
          uniformData[0] = prefersReduced ? 0 : (now - start) * 0.001;
          uniformData[1] = canvas.width / Math.max(1, canvas.height);
          device.queue.writeBuffer(uniformBuffer, 0, uniformData);

          const encoder = device.createCommandEncoder();
          const view = context.getCurrentTexture().createView();
          const pass = encoder.beginRenderPass({
            colorAttachments: [
              {
                view,
                clearValue: { r: 0.022, g: 0.026, b: 0.035, a: 1 },
                loadOp: 'clear',
                storeOp: 'store',
              },
            ],
          });
          pass.setPipeline(pipeline);
          pass.setBindGroup(0, bindGroup);
          pass.draw(3);
          pass.end();
          device.queue.submit([encoder.finish()]);

          if (!prefersReduced) {
            rafId = requestAnimationFrame(render);
          }
        };

        rafId = requestAnimationFrame(render);
      } catch {
        startCanvas2DFallback();
      }
    };

    initWebGPU();

    return () => {
      disposed = true;
      cancelAnimationFrame(rafId);
      window.removeEventListener('resize', resize);
    };
  }, []);

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 z-0 h-full w-full"
    />
  );
}
