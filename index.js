import * as THREE from "three";

import { GLTFLoader } from "three/examples/jsm/Addons.js";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";

function main() {
  const canvas = document.querySelector("#c");
  const renderer = new THREE.WebGLRenderer({ antialias: true, canvas });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.2;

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
  scene.background = new THREE.Color(0x030508);
  const annotationColumns = {
    left: document.querySelector("#annotation-left-cards"),
    right: document.querySelector("#annotation-right-cards"),
  };
  const annotationLines = document.querySelector("#annotation-lines");
  const annotations = [];

  function connectMarkerToNote(marker, title, color) {
    const card = document.createElement("section");
    card.className = "annotation-card";
    card.dataset.side = annotations.length % 2 === 0 ? "left" : "right";
    card.style.setProperty("--marker-color", color);
    const heading = document.createElement("h2");
    heading.textContent = title;
    card.append(heading);
    annotationColumns[card.dataset.side].append(card);

    const line = document.createElementNS("http://www.w3.org/2000/svg", "line");
    line.setAttribute("class", "annotation-line");
    line.setAttribute("stroke", color);
    annotationLines.append(line);
    annotations.push({ marker, card, line });
  }

  {
    const skyColor = 0xeaf3ff;
    const groundColor = 0xb0aaa2;
    const intensity = 1.35;
    const light = new THREE.HemisphereLight(skyColor, groundColor, intensity);
    scene.add(light);
  }

  scene.add(new THREE.AmbientLight(0xffffff, 0.8));

  {
    const color = 0xffffff;
    const intensity = 0.65;
    const light = new THREE.DirectionalLight(color, intensity);
    light.position.set(-4, 8, 5);
    scene.add(light);
    scene.add(light.target);
  }

  const fillLight = new THREE.DirectionalLight(0xd8e7ff, 0.3);
  fillLight.position.set(5, 4, -6);
  scene.add(fillLight);

  function frameArea(sizeToFitOnScreen, boxSize, boxCenter, camera) {
    const halfFovY = THREE.MathUtils.degToRad(camera.fov * 0.5);
    const halfFovX = Math.atan(Math.tan(halfFovY) * camera.aspect);
    const limitingHalfFov = Math.min(halfFovX, halfFovY);
    const radius = sizeToFitOnScreen;
    const distance = (radius / Math.sin(limitingHalfFov)) * 1.15;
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
    camera.near = Math.max(boxSize / 1000, 0.1);
    camera.far = boxSize * 100;

    camera.updateProjectionMatrix();

    // point the camera to look at the center of the box
    camera.lookAt(boxCenter.x, boxCenter.y, boxCenter.z);
  }

  function addRedMarker(
    box,
    {
      radiusFactor = 0.32,
      minRadius = 2.5,
      heightOffset = 2,
      title = "Model marker",
    } = {},
  ) {
    if (box.isEmpty()) return;

    const size = box.getSize(new THREE.Vector3());
    const radius = Math.max(minRadius, Math.max(size.x, size.z) * radiusFactor);
    const canvas = document.createElement("canvas");
    canvas.width = canvas.height = 256;
    const context = canvas.getContext("2d");
    context.beginPath();
    context.arc(128, 128, 94, 0, Math.PI * 2);
    context.shadowColor = "rgba(0, 0, 0, 0.65)";
    context.shadowBlur = 12;
    context.fillStyle = "#ff1010";
    context.fill();
    context.shadowBlur = 0;
    context.lineWidth = 18;
    context.strokeStyle = "#ffffff";
    context.stroke();
    context.lineWidth = 5;
    context.strokeStyle = "#202020";
    context.stroke();
    const texture = new THREE.CanvasTexture(canvas);
    texture.colorSpace = THREE.SRGBColorSpace;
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
      box.max.y + Math.max(heightOffset, size.y * 0.15),
      (box.min.z + box.max.z) / 2,
    );
    marker.renderOrder = 10;
    scene.add(marker);
    connectMarkerToNote(marker, title, "#e51c2a");
  }

  function addCctvMarker(position) {
    const canvas = document.createElement("canvas");
    canvas.width = canvas.height = 256;
    const context = canvas.getContext("2d");
    context.beginPath();
    context.arc(128, 128, 112, 0, Math.PI * 2);
    context.fillStyle = "#0877d1";
    context.fill();
    context.lineWidth = 18;
    context.strokeStyle = "#ffffff";
    context.stroke();
    context.lineWidth = 6;
    context.strokeStyle = "#142536";
    context.stroke();

    // Simple white camera glyph inside the circular marker.
    context.fillStyle = "#ffffff";
    context.fillRect(73, 103, 91, 55);
    context.beginPath();
    context.moveTo(164, 116);
    context.lineTo(196, 98);
    context.lineTo(196, 166);
    context.lineTo(164, 148);
    context.closePath();
    context.fill();
    context.fillRect(94, 158, 14, 26);

    const texture = new THREE.CanvasTexture(canvas);
    texture.colorSpace = THREE.SRGBColorSpace;
    const marker = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: texture,
        transparent: true,
        depthTest: false,
        toneMapped: false,
      }),
    );
    marker.scale.set(4.5, 4.5, 1);
    marker.position.copy(position);
    marker.renderOrder = 11;
    scene.add(marker);
    connectMarkerToNote(marker, "CCTV camera", "#0877d1");
  }

  function findBuildingCorner(objects, bounds, xSide, zSide) {
    const size = bounds.getSize(new THREE.Vector3());
    const target = new THREE.Vector3(
      xSide > 0 ? bounds.max.x : bounds.min.x,
      bounds.max.y - Math.min(2, size.y * 0.08),
      zSide > 0 ? bounds.max.z : bounds.min.z,
    );
    let nearestPoint = null;
    let nearestScore = Infinity;
    const point = new THREE.Vector3();

    objects.forEach((object) => {
      const positions = object.geometry?.attributes?.position;
      if (!positions) return;

      for (let i = 0; i < positions.count; i += 1) {
        point.fromBufferAttribute(positions, i).applyMatrix4(object.matrixWorld);
        const dx = (point.x - target.x) / Math.max(size.x, 1);
        const dy = (point.y - target.y) / Math.max(size.y, 1);
        const dz = (point.z - target.z) / Math.max(size.z, 1);
        const score = dx * dx + dz * dz + dy * dy * 0.4;
        if (score < nearestScore) {
          nearestScore = score;
          nearestPoint = point.clone();
        }
      }
    });

    return nearestPoint ?? target;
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
      addRedMarker(tramBounds, { title: "Metrolink tram" });

      // The exported police vehicle is identified by its Polizia lightbar assembly.
      const policeNodeIndex = sourceNodes.findIndex((node) =>
        /polizia led lightbar/i.test(node.name ?? ""),
      );
      const policeObjects = objectsForNodeIndices(new Set([policeNodeIndex]));
      if (policeNodeIndex >= 0 && policeObjects[0]?.parent) {
        addRedMarker(new THREE.Box3().setFromObject(policeObjects[0].parent), {
          title: "Police van",
        });
      } else {
        console.warn("Could not find the police vehicle lightbar in the GLTF.");
      }

      // Mark two person models that contain exported mesh geometry.
      ["Man01", "Man02"].forEach((personName) => {
        const personNodeIndex = sourceNodes.findIndex((node) => node.name === personName);
        const personObjects = objectsForNodeIndices(new Set([personNodeIndex]));
        const personBounds = new THREE.Box3();
        personObjects.forEach((object) => {
          personBounds.union(new THREE.Box3().setFromObject(object));
        });
        if (personNodeIndex >= 0 && !personBounds.isEmpty()) {
          addRedMarker(personBounds, {
            radiusFactor: 0.5,
            minRadius: 1.1,
            heightOffset: 0.6,
            title: personName,
          });
        } else {
          console.warn(`Could not find person model ${personName} in the GLTF.`);
        }
      });

      // Mark the newly added billboard and kiosk objects.
      ["Billboard", "Kiosk"].forEach((itemName) => {
        const itemNodeIndex = sourceNodes.findIndex((node) => node.name === itemName);
        const itemObjects = objectsForNodeIndices(new Set([itemNodeIndex]));
        const itemBounds = new THREE.Box3();
        itemObjects.forEach((object) => {
          itemBounds.union(new THREE.Box3().setFromObject(object));
        });
        if (itemNodeIndex >= 0 && !itemBounds.isEmpty()) {
          addRedMarker(itemBounds, { title: itemName });
        } else {
          console.warn(`Could not find ${itemName} in the GLTF.`);
        }
      });

      // Three widely spaced building meshes, with CCTV markers near an upper edge.
      [
        { name: "POLYFACE.075", xSide: 1, zSide: 1 },
        { name: "POLYFACE.086", xSide: -1, zSide: 1 },
        { name: "POLYFACE.128", xSide: -1, zSide: -1 },
      ].forEach(({ name: buildingName, xSide, zSide }) => {
          const buildingNodeIndex = sourceNodes.findIndex(
            (node) => node.name === buildingName,
          );
          const buildingObjects = objectsForNodeIndices(new Set([buildingNodeIndex]));
          if (buildingNodeIndex < 0 || !buildingObjects.length) {
            console.warn(`Could not find building mesh ${buildingName} in the GLTF.`);
            return;
          }

          const buildingBounds = new THREE.Box3();
          buildingObjects.forEach((object) => {
            buildingBounds.union(new THREE.Box3().setFromObject(object));
          });
          if (buildingBounds.isEmpty()) return;

          const position = findBuildingCorner(
            buildingObjects,
            buildingBounds,
            xSide,
            zSide,
          );
          addCctvMarker(position);
      });

      // compute the box that contains all the stuff
      // from root and below
      const box = new THREE.Box3().setFromObject(root);

      const boxSize = box.getSize(new THREE.Vector3()).length();
      const boxCenter = box.getCenter(new THREE.Vector3());

      // set the camera to frame the box
      camera.aspect = canvas.clientWidth / canvas.clientHeight;
      camera.updateProjectionMatrix();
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
    const pixelRatio = renderer.getPixelRatio();
    const needResize =
      canvas.width !== Math.floor(width * pixelRatio) ||
      canvas.height !== Math.floor(height * pixelRatio);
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

    annotations.forEach(({ marker, card, line }) => {
      const point = marker.getWorldPosition(new THREE.Vector3()).project(camera);
      const viewBounds = canvas.getBoundingClientRect();
      const startX = viewBounds.left + (point.x * 0.5 + 0.5) * viewBounds.width;
      const startY = viewBounds.top + (-point.y * 0.5 + 0.5) * viewBounds.height;
      const visible =
        point.z >= -1 && point.z <= 1 &&
        startX >= viewBounds.left && startX <= viewBounds.right &&
        startY >= viewBounds.top && startY <= viewBounds.bottom;
      const cardBounds = card.getBoundingClientRect();
      const endX = card.dataset.side === "left" ? cardBounds.right : cardBounds.left;
      const endY = cardBounds.top + cardBounds.height / 2;
      line.setAttribute("x1", startX);
      line.setAttribute("y1", startY);
      line.setAttribute("x2", endX);
      line.setAttribute("y2", endY);
      line.style.display = visible ? "" : "none";
    });

    requestAnimationFrame(render);
  }

  requestAnimationFrame(render);
}

main();
