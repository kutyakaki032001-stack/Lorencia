import * as THREE from 'three';
import { createItemModel3D } from './models';

const PREVIEW_SIZE = 96;

class ItemPreviewService {
  private renderer: THREE.WebGLRenderer | null = null;
  private scene: THREE.Scene | null = null;
  private camera: THREE.PerspectiveCamera | null = null;
  private pivot: THREE.Group | null = null;
  private modelCache = new Map<string, THREE.Group>();
  private thumbnailCache = new Map<string, string>();
  private activeModelId: string | null = null;

  private ensureInit(): boolean {
    if (this.renderer) return true;
    if (typeof document === 'undefined') return false;

    try {
      const renderer = new THREE.WebGLRenderer({
        alpha: true,
        antialias: true,
        preserveDrawingBuffer: true,
      });
      renderer.setSize(PREVIEW_SIZE, PREVIEW_SIZE);
      renderer.setPixelRatio(1);
      renderer.outputColorSpace = THREE.SRGBColorSpace;
      renderer.setClearColor(0x000000, 0);

      const scene = new THREE.Scene();
      const camera = new THREE.PerspectiveCamera(38, 1, 0.1, 20);
      camera.position.set(0, 0.22, 2.25);
      camera.lookAt(0, 0, 0);

      const hemi = new THREE.HemisphereLight(0xdbeafe, 0x3b2f26, 1.35);
      const key = new THREE.DirectionalLight(0xfff4d6, 2.0);
      key.position.set(2.2, 3.0, 2.8);
      const rim = new THREE.DirectionalLight(0x60a5fa, 1.0);
      rim.position.set(-2.5, 1.0, -2.0);
      scene.add(hemi, key, rim);

      const pivot = new THREE.Group();
      scene.add(pivot);

      this.renderer = renderer;
      this.scene = scene;
      this.camera = camera;
      this.pivot = pivot;
      return true;
    } catch {
      return false;
    }
  }

  private mountModel(itemId: string): boolean {
    if (!this.ensureInit() || !this.pivot) return false;
    if (this.activeModelId === itemId) return true;

    while (this.pivot.children.length > 0) {
      this.pivot.remove(this.pivot.children[0]);
    }

    let model = this.modelCache.get(itemId);
    if (!model) {
      model = createItemModel3D(itemId);
      // Normalize bounding sphere/box to fit neatly inside viewport
      const box = new THREE.Box3().setFromObject(model);
      const size = new THREE.Vector3();
      const center = new THREE.Vector3();
      box.getSize(size);
      box.getCenter(center);
      const maxDim = Math.max(0.2, size.x, size.y, size.z);
      const scale = 1.15 / maxDim;
      model.scale.setScalar(scale);
      model.position.set(
        -center.x * scale,
        -center.y * scale,
        -center.z * scale
      );
      this.modelCache.set(itemId, model);
    }

    this.pivot.add(model);
    this.activeModelId = itemId;
    return true;
  }

  public getStaticThumbnail(itemId: string): string | null {
    const cached = this.thumbnailCache.get(itemId);
    if (cached) return cached;
    if (!this.mountModel(itemId) || !this.renderer || !this.scene || !this.camera || !this.pivot) {
      return null;
    }
    this.pivot.rotation.set(0.18, 0.45, 0);
    this.renderer.render(this.scene, this.camera);
    const dataUrl = this.renderer.domElement.toDataURL('image/png');
    this.thumbnailCache.set(itemId, dataUrl);
    return dataUrl;
  }

  public renderRotatingToCanvas(
    itemId: string,
    angleRad: number,
    targetCanvas: HTMLCanvasElement
  ): void {
    if (
      !this.mountModel(itemId) ||
      !this.renderer ||
      !this.scene ||
      !this.camera ||
      !this.pivot
    ) {
      return;
    }
    this.pivot.rotation.set(0.18, angleRad, 0);
    this.renderer.render(this.scene, this.camera);
    const ctx = targetCanvas.getContext('2d');
    if (!ctx) return;
    ctx.clearRect(0, 0, targetCanvas.width, targetCanvas.height);
    ctx.drawImage(
      this.renderer.domElement,
      0,
      0,
      targetCanvas.width,
      targetCanvas.height
    );
  }
}

export const itemPreviewService = new ItemPreviewService();
