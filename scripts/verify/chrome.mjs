/**
 * The system Chrome the verify scripts drive, on macOS, Windows and Linux (`CHROME_PATH` overrides it), always on the
 * real GPU through the platform's ANGLE backend, never SwiftShader.
 */
import { existsSync } from "node:fs";

const INSTALLED = {
  darwin: ["/Applications/Google Chrome.app/Contents/MacOS/Google Chrome"],
  win32: ["C:/Program Files/Google/Chrome/Application/chrome.exe", "C:/Program Files (x86)/Google/Chrome/Application/chrome.exe", "C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe"],
  linux: ["/usr/bin/google-chrome", "/usr/bin/chromium"],
};
const ANGLE = { darwin: "metal", win32: "d3d11" }[process.platform];
const installed = INSTALLED[process.platform] ?? INSTALLED.linux;

export const CHROME = process.env.CHROME_PATH || (installed.find((p) => existsSync(p)) ?? installed[0]);
export const GPU_ARGS = ANGLE ? [`--use-angle=${ANGLE}`, "--ignore-gpu-blocklist"] : [];
export const CHROME_ARGS = [...GPU_ARGS, "--hide-scrollbars"];
export const PHONE_UA = "Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1";

/**
 * Console warnings that are not the page's: remarks of Direct3D's shader compiler ("warning X4122: …"), which three.js
 * passes on as a warning on Windows only, and three.js's note that the Clock inside @react-three/fiber is deprecated.
 */
export const driverNote = (text) => /\bwarning X\d{4}:|^THREE\.Clock: This module has been deprecated/.test(text);
