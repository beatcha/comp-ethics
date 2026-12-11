import * as THREE from "three";

import { GLTFLoader } from "three/examples/jsm/Addons.js";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";

function main() {
  const canvas = document.querySelector("#c");
  const renderer = new THREE.WebGLRenderer({ antialias: true, canvas });
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.1;

  const fov = 45;
  const aspect = 2; // the canvas default
  const near = 0.1;
  const far = 100;
  const camera = new THREE.PerspectiveCamera(fov, aspect, near, far);
  camera.position.set(0, 10, 20);

  const controls = new OrbitControls(camera, canvas);
  controls.target.set(0, 5, 0);
  controls.update();

  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0xb8c3ca);

  {
    const skyColor = 0xe3edf5;
    const groundColor = 0x9a968f;
    const intensity = 1.2;
    const light = new THREE.HemisphereLight(skyColor, groundColor, intensity);
    scene.add(light);
  }

  scene.add(new THREE.AmbientLight(0xffffff, 0.65));

  {
    const color = 0xffffff;
    const intensity = 0.45;
    const light = new THREE.DirectionalLight(color, intensity);
    light.position.set(-4, 8, 5);
    scene.add(light);
    scene.add(light.target);
  }

  function frameArea(sizeToFitOnScreen, boxSize, boxCenter, camera) {
    const halfSizeToFitOnScreen = sizeToFitOnScreen * 0.5;
    const halfFovY = THREE.MathUtils.degToRad(camera.fov * 0.5);
    const distance = halfSizeToFitOnScreen / Math.tan(halfFovY);
    // compute a unit vector that points in the direction the camera is now
    // in the xz plane from the center of the box
    const direction = new THREE.Vector3()
      .subVectors(camera.position, boxCenter)
      .multiply(new THREE.Vector3(1, 0, 1))
      .normalize();

    // move the camera to a position distance units way from the center
    // in whatever direction the camera was from the center already
    camera.position.copy(direction.multiplyScalar(distance).add(boxCenter));

    // pick some near and far values for the frustum that
    // will contain the box.
    camera.near = boxSize / 100;
    camera.far = boxSize * 100;

    camera.updateProjectionMatrix();

    // point the camera to look at the center of the box
    camera.lookAt(boxCenter.x, boxCenter.y, boxCenter.z);
  }

  function addRedMarker(box) {
    if (box.isEmpty()) return;

    const size = box.getSize(new THREE.Vector3());
    const radius = Math.max(2.5, Math.max(size.x, size.z) * 0.32);
    const canvas = document.createElement("canvas");
    canvas.width = canvas.height = 128;
    const context = canvas.getContext("2d");
    context.beginPath();
    context.arc(64, 64, 48, 0, Math.PI * 2);
    context.strokeStyle = "#ff1010";
    context.lineWidth = 14;
    context.stroke();
    const texture = new THREE.CanvasTexture(canvas);
    const marker = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: texture,
        transparent: true,
        depthTest: false,
        toneMapped: false,
      }),
    );
    marker.scale.set(radius * 2, radius * 2, 1);
    marker.position.set(
      (box.min.x + box.max.x) / 2,
      box.max.y + Math.max(2, size.y * 0.35),
      (box.min.z + box.max.z) / 2,
    );
    marker.renderOrder = 10;
    scene.add(marker);
  }

  {
    const gltfLoader = new GLTFLoader();
    gltfLoader.load(new URL("./st-peters-sq.gltf", import.meta.url).href, (gltf) => {
      const root = gltf.scene;
      scene.add(root);
      root.updateMatrixWorld(true);

      const objectsForNodeIndices = (nodeIndices) => {
        const objects = [];
        root.traverse((object) => {
          const association = gltf.parser.associations.get(object);
          if (association && nodeIndices.has(association.nodes)) {
            objects.push(object);
          }
        });
        return objects;
      };

      // Resolve model nodes by their source GLTF names, then use loader associations
      // to find the corresponding objects in the rendered scene graph.
      const sourceNodes = gltf.parser.json.nodes;
      const tramNodeIndices = new Set(
        sourceNodes.flatMap((node, index) =>
          /^tram carriage/i.test(node.name ?? "") && node.children?.length
            ? [index]
            : [],
        ),
      );

      // One marker spans both cars of the Metrolink tram.
      const tramBounds = new THREE.Box3();
      objectsForNodeIndices(tramNodeIndices).forEach((object) => {
        tramBounds.union(new THREE.Box3().setFromObject(object));
      });
      addRedMarker(tramBounds);

      // The exported police vehicle is identified by its Polizia lightbar assembly.
      const policeNodeIndex = sourceNodes.findIndex((node) =>
        /polizia led lightbar/i.test(node.name ?? ""),
      );
      const policeObjects = objectsForNodeIndices(new Set([policeNodeIndex]));
      if (policeNodeIndex >= 0 && policeObjects[0]?.parent) {
        addRedMarker(new THREE.Box3().setFromObject(policeObjects[0].parent));
      } else {
        console.warn("Could not find the police vehicle lightbar in the GLTF.");
      }

      // compute the box that contains all the stuff
      // from root and below
      const box = new THREE.Box3().setFromObject(root);

      const boxSize = box.getSize(new THREE.Vector3()).length();
      const boxCenter = box.getCenter(new THREE.Vector3());

      // set the camera to frame the box
      frameArea(boxSize * 0.5, boxSize, boxCenter, camera);

      // update the Trackball controls to handle the new size
      controls.maxDistance = boxSize * 10;
      controls.target.copy(boxCenter);
      controls.update();
    }, undefined, (error) => {
      console.error("Could not load st-peters-sq.gltf:", error);
    });
  }

  function resizeRendererToDisplaySize(renderer) {
    const canvas = renderer.domElement;
    const width = canvas.clientWidth;
    const height = canvas.clientHeight;
    const needResize = canvas.width !== width || canvas.height !== height;
    if (needResize) {
      renderer.setSize(width, height, false);
    }

    return needResize;
  }

  function render() {
    if (resizeRendererToDisplaySize(renderer)) {
      const canvas = renderer.domElement;
      camera.aspect = canvas.clientWidth / canvas.clientHeight;
      camera.updateProjectionMatrix();
    }

    renderer.render(scene, camera);

    requestAnimationFrame(render);
  }

  requestAnimationFrame(render);
}

main();
