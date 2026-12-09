import * as THREE from 'three';

const markGeo = new THREE.RingGeometry(0.5, 0.62, 32);

/** A hidden ring around the station's top, drawn over it; `markClaims` colours and shows it. */
export const stationMark = (root: THREE.Group, at: THREE.Vector3): THREE.Mesh => {
  const m = new THREE.Mesh(markGeo, new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0, depthTest: false, depthWrite: false }));
  m.rotation.x = -Math.PI / 2;
  m.position.copy(at);
  m.renderOrder = 9;
  m.visible = false;
  root.add(m);
  return m;
};
