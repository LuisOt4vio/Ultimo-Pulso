import { useEffect, useRef, useState } from "react";
import * as T from "three";
import { person } from "./game/actors";
import { rehearse, seated } from "./game/troupe";
import { crew, portrait } from "./game/crew";

export function LobbyStage({ faces }: { faces: number[] }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const [loaded, setLoaded] = useState("");
  const key = faces.join(",");
  useEffect(() => {
    const el = canvas.current;
    if (!el) return;
    const slots = key.split(",").map(Number);
    let disposed = false, frame = 0;
    const resources = new Set<{ dispose(): void }>();
    function own<V extends { dispose(): void }>(value: V) {
      resources.add(value);
      return value;
    }
    async function setup(surface: HTMLCanvasElement) {
      await rehearse(slots.filter(i => i >= 0).map(i => crew[i].id));
      if (disposed) return;
      const renderer = own(new T.WebGLRenderer({canvas: surface, alpha: true, antialias: true}));
      const scene = new T.Scene();
      const camera = new T.OrthographicCamera(-1,1,1,0,.01,20);
      camera.position.z = 5;
      scene.add(new T.HemisphereLight(0xe1efff,0x87839a,1.65));
      function light(color: number, intensity: number, x: number,y: number,z: number) {
        const lamp = new T.DirectionalLight(color,intensity);
        lamp.position.set(x,y,z);
        scene.add(lamp);
      }
      light(0xffe6ce,2,3,5,5);
      light(0x57eeff,4,-3,3,-3);
      const actors = slots.map((face,i) => {
        if (face < 0) return;
        const actor = person(own,{ who: crew[face].id });
        const pivot = new T.Group();
        pivot.add(actor.root);
        scene.add(pivot);
        const box = new T.Box3().setFromObject(actor.root,true);
        actor.root.position.y -= box.min.y;
        pivot.rotation.y = (.5-(i+.5)/slots.length)*.5;
        return {actor,pivot,height: box.max.y-box.min.y};
      });
      // A pintura do rosto e da roupa chega depois da malha: até lá fica o retrato.
      while (!seated()) {
        await new Promise(done => setTimeout(done,40));
        if (disposed) return;
      }
      let last = -100;
      const motion = !matchMedia("(prefers-reduced-motion: reduce)").matches;
      function draw(time: number) {
        if (motion) frame = requestAnimationFrame(draw);
        if (time-last < 40) return;
        last = time;
        actors.forEach((a,i) => {
          if (!a) return;
          const phase = time*.002+i*2;
          a.actor.breathe(1,1+.005*Math.sin(phase),1);
          a.pivot.rotation.z = .009*Math.sin(phase*.6);
        });
        renderer.render(scene,camera);
      }
      function resize() {
        const w = surface.clientWidth, h = surface.clientHeight;
        if (!w || !h) return;
        renderer.setPixelRatio(Math.min(devicePixelRatio,2));
        renderer.setSize(w,h,false);
        const ratio = w/h;
        camera.right = ratio;
        camera.left = 0;
        camera.updateProjectionMatrix();
        actors.forEach((a,i) => {
          if (!a) return;
          a.pivot.position.set((i+.5)*ratio/slots.length,.095,0);
          a.pivot.scale.setScalar(Math.min(.68,ratio/slots.length*1.95)/a.height);
        });
        renderer.render(scene,camera);
        setLoaded(key);
      }
      resize();
      const observer = new ResizeObserver(resize);
      observer.observe(surface);
      own({dispose: () => observer.disconnect()});
      draw(0);
    }
    setup(el).catch(error => {
      if (!disposed) console.warn("Prévia da turma indisponível",error);
    });
    return () => {
      disposed = true;
      cancelAnimationFrame(frame);
      resources.forEach(r => r.dispose());
    };
  },[key]);
  return <div className="stage-art" aria-hidden="true">
    {faces.map((face,i) => <div key={i} data-filled={face >= 0}>
      {face < 0 ? <span>+</span> : loaded !== key && <img src={portrait(crew[face].id)} alt="" />}
    </div>)}
    <canvas ref={canvas} style={{visibility: loaded === key ? "visible" : "hidden"}}/>
  </div>;
}
