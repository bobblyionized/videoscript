/** The line between the picture and the timeline: play, step, where the playhead is, and what the scene there is meant to be. */
import type { SceneInfo } from "@videoscript/lang";
import { timecode } from "../state.js";
import { el, say } from "./dom.js";
import { icon } from "./icons.js";

export interface Transport {
  root: HTMLElement;
  setPlaying(playing: boolean): void;
  setFrame(frame: number, duration: number, fps: number, scene: SceneInfo | null): void;
}

export function createTransport(on: { toggle(): void; step(frames: number): void }): Transport {
  const back = el("button", { type: "button", class: "key", "data-vs": "step-back", "aria-label": "Back one frame", title: "Back one frame (left arrow)" }, icon("step-back"));
  const play = el("button", { type: "button", class: "key key-play", "data-vs": "play" });
  const forward = el("button", { type: "button", class: "key", "data-vs": "step-forward", "aria-label": "Forward one frame", title: "Forward one frame (right arrow)" }, icon("step-forward"));
  back.addEventListener("click", () => on.step(-1));
  play.addEventListener("click", () => on.toggle());
  forward.addEventListener("click", () => on.step(1));

  const now = el("span", { class: "now" });
  const whole = el("span", { class: "whole" });
  const number = el("span", { class: "number" });
  const name = el("span", { class: "scene-name" });
  const intent = el("span", { class: "scene-intent" });
  const root = el("div", { class: "transport", "data-vs": "transport" },
    el("div", { class: "keys" }, back, play, forward),
    el("p", { class: "timecode", "data-vs": "timecode" }, now, " ", whole, " ", number),
    el("p", { class: "scene-now" }, name, " ", intent));

  const setPlaying = (playing: boolean): void => {
    const label = playing ? "Pause" : "Play";
    if (play.getAttribute("aria-label") === label) return;
    play.setAttribute("aria-label", label);
    play.title = `${label} (space)`;
    play.classList.toggle("live", playing);
    play.replaceChildren(icon(playing ? "pause" : "play", 18));
  };
  setPlaying(false);

  return {
    root,
    setPlaying,
    setFrame(frame, duration, fps, scene) {
      say(now, timecode(frame, fps));
      say(whole, `of ${timecode(duration, fps)}`);
      say(number, `frame ${frame}`);
      say(name, scene?.name ?? "");
      say(intent, scene?.intent ?? "");
      intent.title = scene?.intent ?? "";
    },
  };
}
