import type {
	IDataObject,
	IExecuteFunctions,
	INodeExecutionData,
	INodeType,
	INodeTypeDescription,
	JsonObject,
} from 'n8n-workflow';
import { NodeApiError, NodeConnectionTypes, NodeOperationError } from 'n8n-workflow';

const FORMAT_MIME_TYPES: Record<string, string> = {
	mp3: 'audio/mpeg',
	wav: 'audio/wav',
	opus: 'audio/ogg',
	flac: 'audio/flac',
};

const DEFAULT_SCENES_JSON = JSON.stringify(
	[
		{
			id: 'scene_01_hook',
			voice: 'youtube_hook',
			lang: 'en-us',
			pause_after_ms: 250,
			text: 'Stop paying $80 per million characters for automated video voiceovers.',
		},
		{
			id: 'scene_02_cta',
			voice: 'saas_narrator',
			lang: 'en-us',
			pause_after_ms: 300,
			text: 'SynthCue returns -14 LUFS audio, captions, and Partial Scene Cache in one call.',
		},
	],
	null,
	2,
);

export class SynthCue implements INodeType {
	description: INodeTypeDescription = {
		displayName: 'SynthCue',
		name: 'synthCue',
		icon: { light: 'file:synthcue.svg', dark: 'file:synthcue.svg' },
		group: ['transform'],
		version: 1,
		subtitle: '={{$parameter["operation"]}}',
		description:
			'Programmable TTS API: generate -14 LUFS audio, @remotion/captions, multi-scene timelines with Partial Scene Cache, and timeline-matched SRT dubbing.',
		defaults: {
			name: 'SynthCue',
		},
		usableAsTool: true,
		inputs: [NodeConnectionTypes.Main],
		outputs: [NodeConnectionTypes.Main],
		credentials: [
			{
				name: 'synthCueApi',
				required: true,
			},
		],
		properties: [
			{
				displayName: 'Operation',
				name: 'operation',
				type: 'options',
				noDataExpression: true,
				options: [
					{
						name: 'Check Balance',
						value: 'getBalance',
						description: 'Check remaining USD credit balance, expiry, and estimated characters',
						action: 'Check credit balance',
					},
					{
						name: 'Dub SRT File',
						value: 'dubSrt',
						description:
							'Convert an .srt subtitle file into a timeline-matched voiceover track with strict_speedup',
						action: 'Dub an SRT file into audio',
					},
					{
						name: 'Generate Speech',
						value: 'generateSpeech',
						description:
							'Synthesize -14 LUFS audio with binary output, SRT, ASS karaoke, and @remotion/captions JSON',
						action: 'Generate speech audio and captions',
					},
					{
						name: 'List Voices',
						value: 'listVoices',
						description: 'List 46 commercial-safe voices across 10 languages and 6 Studio Blends',
						action: 'List available voices',
					},
					{
						name: 'Render Multi-Scene Timeline',
						value: 'renderTimeline',
						description:
							'Render a storyboard array into one master track with Partial Scene Cache ($0 on unchanged scenes)',
						action: 'Render multi scene timeline',
					},
				],
				default: 'generateSpeech',
			},

			// ── Generate Speech ──────────────────────────────────────────────────
			{
				displayName: 'Text',
				name: 'text',
				type: 'string',
				typeOptions: { rows: 4 },
				required: true,
				default: '',
				placeholder: 'Enter narration text. Supports inline stress like [NEVER](+2).',
				description: 'Script text to synthesize (supports inline stress and built-in Tech Lexicon)',
				displayOptions: {
					show: {
						operation: ['generateSpeech'],
					},
				},
			},
			{
				displayName: 'Voice',
				name: 'voice',
				type: 'string',
				default: 'saas_narrator',
				description:
					'SynthCue voice ID (e.g. af_heart, am_michael), Studio Blend (saas_narrator, youtube_hook), or custom blend (af_heart:0.7+bf_emma:0.3)',
				displayOptions: {
					show: {
						operation: ['generateSpeech', 'dubSrt'],
					},
				},
			},

			// ── Render Multi-Scene Timeline ──────────────────────────────────────
			{
				displayName: 'Scenes JSON',
				name: 'scenesJson',
				type: 'json',
				required: true,
				default: DEFAULT_SCENES_JSON,
				description:
					'JSON array of scene objects with scene ID, voice, text, and optional pause_after_ms',
				displayOptions: {
					show: {
						operation: ['renderTimeline'],
					},
				},
			},
			{
				displayName: 'FPS',
				name: 'fps',
				type: 'number',
				typeOptions: { minValue: 1, maxValue: 120 },
				default: 30,
				description: 'Target video frame rate for exact start_frame and total_frames calculation',
				displayOptions: {
					show: {
						operation: ['renderTimeline'],
					},
				},
			},

			// ── Dub SRT File ─────────────────────────────────────────────────────
			{
				displayName: 'SRT Input Mode',
				name: 'srtInputMode',
				type: 'options',
				options: [
					{ name: 'Binary SRT File', value: 'binary' },
					{ name: 'Raw SRT Text', value: 'text' },
				],
				default: 'text',
				displayOptions: {
					show: {
						operation: ['dubSrt'],
					},
				},
			},
			{
				displayName: 'SRT Content',
				name: 'srtContent',
				type: 'string',
				typeOptions: { rows: 6 },
				required: true,
				default:
					'1\n00:00:00,200 --> 00:00:03,400\nWelcome to SynthCue timeline-matched dubbing.\n',
				description: 'Raw SubRip (.srt) subtitle content',
				displayOptions: {
					show: {
						operation: ['dubSrt'],
						srtInputMode: ['text'],
					},
				},
			},
			{
				displayName: 'Input Binary Property',
				name: 'inputBinaryProperty',
				type: 'string',
				default: 'data',
				required: true,
				description: 'Name of the binary property containing the .srt file',
				displayOptions: {
					show: {
						operation: ['dubSrt'],
						srtInputMode: ['binary'],
					},
				},
			},
			{
				displayName: 'Timing Fit Mode',
				name: 'fitMode',
				type: 'options',
				options: [
					{
						name: 'Strict Speedup (Recommended)',
						value: 'strict_speedup',
						description: 'Speeds up slightly overflowing cues up to Max Speed to stay on timeline',
					},
					{
						name: 'Natural',
						value: 'natural',
						description: 'Preserves 1.0x cadence and reports any cue overruns in overflow_warnings',
					},
				],
				default: 'strict_speedup',
				displayOptions: {
					show: {
						operation: ['dubSrt'],
					},
				},
			},
			{
				displayName: 'Max Speed',
				name: 'maxSpeed',
				type: 'number',
				typeOptions: { minValue: 1.0, maxValue: 1.8, numberPrecision: 2 },
				default: 1.25,
				description: 'Maximum speed multiplier allowed when fitting overflowing SRT cues',
				displayOptions: {
					show: {
						operation: ['dubSrt'],
						fitMode: ['strict_speedup'],
					},
				},
			},

			// ── Shared Audio Output Options ──────────────────────────────────────
			{
				displayName: 'Audio Format',
				name: 'format',
				type: 'options',
				options: [
					{ name: 'MP3', value: 'mp3' },
					{ name: 'WAV', value: 'wav' },
					{ name: 'Opus', value: 'opus' },
					{ name: 'FLAC', value: 'flac' },
				],
				default: 'mp3',
				displayOptions: {
					show: {
						operation: ['generateSpeech', 'renderTimeline', 'dubSrt'],
					},
				},
			},
			{
				displayName: 'Download Audio as Binary',
				name: 'downloadAudio',
				type: 'boolean',
				default: true,
				description:
					'Whether to download the generated audio file and attach it as binary data for downstream nodes (FFmpeg, Google Drive, S3, Telegram)',
				displayOptions: {
					show: {
						operation: ['generateSpeech', 'renderTimeline', 'dubSrt'],
					},
				},
			},
			{
				displayName: 'Output Binary Property',
				name: 'binaryPropertyName',
				type: 'string',
				default: 'data',
				description: 'Name of the binary property to store the downloaded audio file',
				displayOptions: {
					show: {
						operation: ['generateSpeech', 'renderTimeline', 'dubSrt'],
						downloadAudio: [true],
					},
				},
			},

			// ── Additional Options (Generate Speech / Timeline / Dub) ────────────
			{
				displayName: 'Additional Options',
				name: 'additionalOptions',
				type: 'collection',
				placeholder: 'Add Option',
				default: {},
				displayOptions: {
					show: {
						operation: ['generateSpeech', 'renderTimeline', 'dubSrt'],
					},
				},
				options: [
					{
						displayName: 'Broadcast Loudness (LUFS)',
						name: 'lufsTarget',
						type: 'number',
						default: -14,
						description: 'Target integrated loudness in LUFS (-14 for YouTube/Shorts/LinkedIn)',
					},
					{
						displayName: 'Custom Pronunciations (JSON)',
						name: 'pronunciationsJson',
						type: 'json',
						default: '{}',
						description: 'Optional JSON map of brand terms to IPA or phonetic hints',
					},
					{
						displayName: 'Enable Developer Tech Lexicon',
						name: 'enableTechLexicon',
						type: 'boolean',
						default: true,
						description:
							'Whether to apply SynthCue built-in 75+ term IPA lexicon (kubectl, PostgreSQL, OAuth, Remotion) while keeping clean captions',
					},
					{
						displayName: 'Include SRT & Captions',
						name: 'returnSrt',
						type: 'boolean',
						default: true,
						description: 'Whether to generate SRT, ASS karaoke, and @remotion/captions JSON',
					},
					{
						displayName: 'Language',
						name: 'lang',
						type: 'options',
						options: [
							{ name: 'Auto (Infer From Voice)', value: '' },
							{ name: 'Chinese (Mandarin)', value: 'zh' },
							{ name: 'English (UK)', value: 'en-gb' },
							{ name: 'English (US)', value: 'en-us' },
							{ name: 'French', value: 'fr' },
							{ name: 'German', value: 'de' },
							{ name: 'Hindi', value: 'hi' },
							{ name: 'Italian', value: 'it' },
							{ name: 'Japanese', value: 'ja' },
							{ name: 'Portuguese (Brazil)', value: 'pt-br' },
							{ name: 'Spanish', value: 'es' },
						],
						default: '',
					},
					{
						displayName: 'Speed',
						name: 'speed',
						type: 'number',
						typeOptions: { minValue: 0.5, maxValue: 2.0, numberPrecision: 2 },
						default: 1.0,
						description: 'Speech playback speed (Generate Speech only)',
					},
				],
			},

			// ── List Voices Filters ──────────────────────────────────────────────
			{
				displayName: 'Voice Filters',
				name: 'voiceFilters',
				type: 'collection',
				placeholder: 'Add Filter',
				default: {},
				displayOptions: {
					show: {
						operation: ['listVoices'],
					},
				},
				options: [
					{
						displayName: 'Language',
						name: 'lang',
						type: 'string',
						default: '',
						placeholder: 'en-us',
					},
					{
						displayName: 'Gender',
						name: 'gender',
						type: 'options',
						options: [
							{ name: 'All', value: '' },
							{ name: 'Female', value: 'female' },
							{ name: 'Male', value: 'male' },
						],
						default: '',
					},
					{
						displayName: 'Grade',
						name: 'grade',
						type: 'options',
						options: [
							{ name: 'All', value: '' },
							{ name: 'Studio', value: 'studio' },
							{ name: 'Beta', value: 'beta' },
						],
						default: '',
					},
				],
			},
		],
	};

	async execute(this: IExecuteFunctions): Promise<INodeExecutionData[][]> {
		const items = this.getInputData();
		const returnData: INodeExecutionData[] = [];
		const credentials = await this.getCredentials('synthCueApi');
		const baseUrl = String(credentials.baseUrl || 'https://api.synthcue.com').replace(/\/+$/, '');

		for (let i = 0; i < items.length; i++) {
			try {
				const operation = this.getNodeParameter('operation', i) as string;

				if (operation === 'getBalance') {
					const response = (await this.helpers.httpRequestWithAuthentication.call(
						this,
						'synthCueApi',
						{
							method: 'GET',
							url: `${baseUrl}/v1/balance`,
							json: true,
						},
					)) as IDataObject;
					returnData.push({ json: response, pairedItem: { item: i } });
					continue;
				}

				if (operation === 'listVoices') {
					const filters = this.getNodeParameter('voiceFilters', i, {}) as IDataObject;
					const response = (await this.helpers.httpRequestWithAuthentication.call(
						this,
						'synthCueApi',
						{
							method: 'GET',
							url: `${baseUrl}/v1/voices`,
							json: true,
						},
					)) as IDataObject;

					let voices = Array.isArray(response.voices) ? (response.voices as IDataObject[]) : [];
					const langFilter = typeof filters.lang === 'string' ? filters.lang.trim().toLowerCase() : '';
					const genderFilter = typeof filters.gender === 'string' ? filters.gender.trim().toLowerCase() : '';
					const gradeFilter = typeof filters.grade === 'string' ? filters.grade.trim().toLowerCase() : '';

					if (langFilter) {
						voices = voices.filter((v) => String(v.lang || '').toLowerCase() === langFilter);
					}
					if (genderFilter) {
						voices = voices.filter((v) => String(v.gender || '').toLowerCase() === genderFilter);
					}
					if (gradeFilter) {
						voices = voices.filter((v) => String(v.grade || '').toLowerCase() === gradeFilter);
					}

					returnData.push({
						json: {
							...response,
							voices,
							voice_count: voices.length,
						},
						pairedItem: { item: i },
					});
					continue;
				}

				const format = (this.getNodeParameter('format', i, 'mp3') as string).toLowerCase();
				const downloadAudio = this.getNodeParameter('downloadAudio', i, true) as boolean;
				const binaryPropertyName = downloadAudio
					? (this.getNodeParameter('binaryPropertyName', i, 'data') as string)
					: 'data';
				const additional = this.getNodeParameter('additionalOptions', i, {}) as IDataObject;

				let response: IDataObject;
				let filePrefix = 'synthcue';

				if (operation === 'generateSpeech') {
					const text = this.getNodeParameter('text', i) as string;
					const voice = this.getNodeParameter('voice', i, 'saas_narrator') as string;
					const body: IDataObject = {
						text,
						voice,
						format,
						speed: typeof additional.speed === 'number' ? additional.speed : 1.0,
						return_srt: additional.returnSrt !== false,
						lufs_target: typeof additional.lufsTarget === 'number' ? additional.lufsTarget : -14,
						enable_tech_lexicon: additional.enableTechLexicon !== false,
					};
					if (typeof additional.lang === 'string' && additional.lang.trim()) {
						body.lang = additional.lang.trim();
					}
					if (additional.pronunciationsJson) {
						const parsed =
							typeof additional.pronunciationsJson === 'string'
								? JSON.parse(additional.pronunciationsJson)
								: additional.pronunciationsJson;
						if (parsed && typeof parsed === 'object' && Object.keys(parsed).length > 0) {
							body.pronunciations = parsed;
						}
					}

					response = (await this.helpers.httpRequestWithAuthentication.call(
						this,
						'synthCueApi',
						{
							method: 'POST',
							url: `${baseUrl}/v1/tts/generate`,
							body,
							json: true,
						},
					)) as IDataObject;
					filePrefix = String(response.id || 'speech');
				} else if (operation === 'renderTimeline') {
					const scenesRaw = this.getNodeParameter('scenesJson', i) as string | IDataObject[];
					const fps = this.getNodeParameter('fps', i, 30) as number;
					let scenes: unknown;
					try {
						scenes = typeof scenesRaw === 'string' ? JSON.parse(scenesRaw) : scenesRaw;
					} catch {
						throw new NodeOperationError(this.getNode(), 'Scenes JSON must be a valid JSON array.', {
							itemIndex: i,
						});
					}
					if (!Array.isArray(scenes) || scenes.length === 0) {
						throw new NodeOperationError(
							this.getNode(),
							'Scenes JSON must be a non-empty array of scene objects.',
							{ itemIndex: i },
						);
					}

					const body: IDataObject = {
						scenes: scenes as IDataObject[],
						fps,
						format,
						lufs_target: typeof additional.lufsTarget === 'number' ? additional.lufsTarget : -14,
					};

					response = (await this.helpers.httpRequestWithAuthentication.call(
						this,
						'synthCueApi',
						{
							method: 'POST',
							url: `${baseUrl}/v1/timeline/render`,
							body,
							json: true,
						},
					)) as IDataObject;
					filePrefix = String(response.id || 'timeline');
				} else if (operation === 'dubSrt') {
					const srtInputMode = this.getNodeParameter('srtInputMode', i, 'text') as string;
					let srt = '';
					if (srtInputMode === 'binary') {
						const inputBinaryProp = this.getNodeParameter('inputBinaryProperty', i, 'data') as string;
						const buf = await this.helpers.getBinaryDataBuffer(i, inputBinaryProp);
						srt = buf.toString('utf8');
					} else {
						srt = this.getNodeParameter('srtContent', i) as string;
					}

					const voice = this.getNodeParameter('voice', i, 'am_michael') as string;
					const fitMode = this.getNodeParameter('fitMode', i, 'strict_speedup') as string;
					const maxSpeed =
						fitMode === 'strict_speedup'
							? (this.getNodeParameter('maxSpeed', i, 1.25) as number)
							: 1.0;

					const body: IDataObject = {
						srt,
						voice,
						fit_mode: fitMode,
						max_speed: maxSpeed,
						format,
						enable_tech_lexicon: additional.enableTechLexicon !== false,
					};
					if (typeof additional.lang === 'string' && additional.lang.trim()) {
						body.lang = additional.lang.trim();
					}

					response = (await this.helpers.httpRequestWithAuthentication.call(
						this,
						'synthCueApi',
						{
							method: 'POST',
							url: `${baseUrl}/v1/dub/srt`,
							body,
							json: true,
						},
					)) as IDataObject;
					filePrefix = String(response.id || 'dub');
				} else {
					throw new NodeOperationError(this.getNode(), `Unsupported operation: ${operation}`, {
						itemIndex: i,
					});
				}

				const outItem: INodeExecutionData = {
					json: response,
					pairedItem: { item: i },
				};

				if (downloadAudio && typeof response.audio_url === 'string' && response.audio_url) {
					const audioArrayBuffer = (await this.helpers.httpRequestWithAuthentication.call(
						this,
						'synthCueApi',
						{
							method: 'GET',
							url: response.audio_url,
							encoding: 'arraybuffer',
						},
					)) as ArrayBuffer;
					const audioBuffer = Buffer.from(audioArrayBuffer);
					const mimeType = FORMAT_MIME_TYPES[format] || 'audio/mpeg';
					const binaryData = await this.helpers.prepareBinaryData(
						audioBuffer,
						`${filePrefix}.${format}`,
						mimeType,
					);
					outItem.binary = {
						[binaryPropertyName]: binaryData,
					};
				}

				returnData.push(outItem);
			} catch (error) {
				if (this.continueOnFail()) {
					returnData.push({
						json: {
							error: error instanceof Error ? error.message : String(error),
						},
						pairedItem: { item: i },
					});
					continue;
				}
				throw new NodeApiError(this.getNode(), error as JsonObject, { itemIndex: i });
			}
		}

		return [returnData];
	}
}
