import * as THREE from "three";
import { Fallback2DRenderer } from "./fallback-2d.js";

export class SceneManager {
  constructor(containerId = "game-container") {
    this.container = document.getElementById(containerId);

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0x230d47);
    this.scene.fog = new THREE.FogExp2(0x230d47, 0.012);

    this.camera = new THREE.PerspectiveCamera(
      75,
      window.innerWidth / window.innerHeight,
      0.1,
      250
    );
    this.camera.rotation.order = "YXZ";

    this.renderer = null;
    this.fallback2D = null;
    this.webglAvailable = false;
    this.render2DFallback = null;

    try {
      this.renderer = new THREE.WebGLRenderer({
        antialias: true,
        powerPreference: "high-performance"
      });
      this.renderer.setSize(window.innerWidth, window.innerHeight);
      this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
      this.renderer.shadowMap.enabled = true;
      this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;

      if (this.container) {
        this.container.innerHTML = "";
        this.container.appendChild(this.renderer.domElement);
      }

      this.webglAvailable = true;
    } catch (err) {
      this.renderer = null;
      this.webglAvailable = false;
      this.fallback2D = new Fallback2DRenderer(containerId);
      console.warn("WebGL no disponible, usando respaldo 2D:", err);
    }

    this.baseFov = 75;
    this.scopedFov = 26;
    this.isScoped = false;

    this.updateCallbacks = [];
    this.clock = new THREE.Clock();

    this._setupLights();
    this._bindEvents();
  }

  _setupLights() {
    const ambient = new THREE.AmbientLight(0xffffff, 0.75);
    this.scene.add(ambient);

    const hemi = new THREE.HemisphereLight(0xffe66d, 0x3a0ca3, 0.65);
    this.scene.add(hemi);

    const dirLight = new THREE.DirectionalLight(0xfff3b0, 1.1);
    dirLight.position.set(18, 32, 20);
    dirLight.castShadow = this.webglAvailable;
    dirLight.shadow.mapSize.width = 1024;
    dirLight.shadow.mapSize.height = 1024;
    dirLight.shadow.camera.near = 2;
    dirLight.shadow.camera.far = 90;

    const d = 35;
    dirLight.shadow.camera.left = -d;
    dirLight.shadow.camera.right = d;
    dirLight.shadow.camera.top = d;
    dirLight.shadow.camera.bottom = -d;

    this.scene.add(dirLight);
  }

  setScoped(scoped) {
    this.isScoped = Boolean(scoped);
    this.camera.fov = this.isScoped ? this.scopedFov : this.baseFov;
    this.camera.updateProjectionMatrix();
  }

  onUpdate(fn) {
    this.updateCallbacks.push(fn);
  }

  startLoop() {
    const animate = () => {
      requestAnimationFrame(animate);
      const dt = Math.min(this.clock.getDelta(), 0.05);

      for (const fn of this.updateCallbacks) {
        fn(dt);
      }

      if (this.webglAvailable && this.renderer) {
        this.renderer.render(this.scene, this.camera);
      } else if (this.fallback2D && typeof this.render2DFallback === "function") {
        this.render2DFallback();
      }
    };
    animate();
  }

  _bindEvents() {
    window.addEventListener("resize", () => {
      if (!this.camera) return;
      this.camera.aspect = window.innerWidth / window.innerHeight;
      this.camera.updateProjectionMatrix();

      if (this.webglAvailable && this.renderer) {
        this.renderer.setSize(window.innerWidth, window.innerHeight);
        this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
      }
    });
  }
}