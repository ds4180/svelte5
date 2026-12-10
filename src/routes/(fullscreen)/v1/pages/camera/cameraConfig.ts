/**
 * ============================================================================
 * [카메라 스튜디오 설정 프리셋 & 셔터 사운드 유틸 (cameraConfig.ts)]
 * ============================================================================
 */

export const RESOLUTION_PRESETS: Record<string, { label: string; width: number; height: number }> = {
	'4k': { label: '4K UHD (2160p)', width: 3840, height: 2160 },
	fhd: { label: 'Full HD (1080p)', width: 1920, height: 1080 },
	hd: { label: 'HD (720p)', width: 1280, height: 720 },
	sd: { label: 'SD (480p)', width: 640, height: 480 }
};

export const FILTER_PRESETS = [
	{ key: 'none', label: '원본 (기본)' },
	{ key: 'vivid', label: '선명' },
	{ key: 'mono', label: '흑백' },
	{ key: 'sepia', label: '세피아' },
	{ key: 'night', label: '야간' }
] as const;

export function createShutterAudioPlayer() {
	let audioCtx: AudioContext | null = null;

	return {
		play(enabled: boolean) {
			if (!enabled || typeof window === 'undefined') return;
			try {
				const AudioClass = window.AudioContext || (window as any).webkitAudioContext;
				if (!AudioClass) return;
				if (!audioCtx || audioCtx.state === 'closed') audioCtx = new AudioClass();
				if (audioCtx.state === 'suspended') audioCtx.resume();

				const t = audioCtx.currentTime;
				const osc1 = audioCtx.createOscillator();
				const osc2 = audioCtx.createOscillator();
				const gain = audioCtx.createGain();

				osc1.type = 'triangle';
				osc1.frequency.setValueAtTime(1400, t);
				osc1.frequency.exponentialRampToValueAtTime(300, t + 0.05);

				osc2.type = 'sine';
				osc2.frequency.setValueAtTime(800, t + 0.04);
				osc2.frequency.exponentialRampToValueAtTime(200, t + 0.1);

				gain.gain.setValueAtTime(0.4, t);
				gain.gain.exponentialRampToValueAtTime(0.001, t + 0.12);

				osc1.connect(gain);
				osc2.connect(gain);
				gain.connect(audioCtx.destination);

				osc1.start(t);
				osc2.start(t + 0.04);
				osc1.stop(t + 0.05);
				osc2.stop(t + 0.12);
			} catch (e) {
				console.warn('셔터 사운드 오류:', e);
			}
		},
		playBeep() {
			if (typeof window === 'undefined') return;
			try {
				const AudioClass = window.AudioContext || (window as any).webkitAudioContext;
				if (!AudioClass) return;
				if (!audioCtx || audioCtx.state === 'closed') audioCtx = new AudioClass();
				if (audioCtx.state === 'suspended') audioCtx.resume();
				const osc = audioCtx.createOscillator();
				const gain = audioCtx.createGain();
				osc.frequency.setValueAtTime(880, audioCtx.currentTime);
				gain.gain.setValueAtTime(0.2, audioCtx.currentTime);
				gain.gain.exponentialRampToValueAtTime(0.01, audioCtx.currentTime + 0.1);
				osc.connect(gain);
				gain.connect(audioCtx.destination);
				osc.start();
				osc.stop(audioCtx.currentTime + 0.1);
			} catch {
				// 오디오 차단 환경 무시
			}
		},
		close() {
			if (audioCtx && audioCtx.state !== 'closed') {
				audioCtx.close().catch(() => {});
			}
			audioCtx = null;
		}
	};
}
