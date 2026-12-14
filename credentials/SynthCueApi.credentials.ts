import type {
	IAuthenticateGeneric,
	ICredentialTestRequest,
	ICredentialType,
	Icon,
	INodeProperties,
} from 'n8n-workflow';

export class SynthCueApi implements ICredentialType {
	name = 'synthCueApi';

	displayName = 'SynthCue API';

	icon: Icon = {
		light: 'file:../nodes/SynthCue/synthcue.svg',
		dark: 'file:../nodes/SynthCue/synthcue.svg',
	};

	documentationUrl = 'https://synthcue.com/integrations/n8n';

	properties: INodeProperties[] = [
		{
			displayName: 'API Key',
			name: 'apiKey',
			type: 'string',
			typeOptions: { password: true },
			default: '',
			required: true,
			description: 'Scoped SynthCue Bearer API key from https://app.synthcue.com/keys',
		},
		{
			displayName: 'Base URL',
			name: 'baseUrl',
			type: 'string',
			default: 'https://api.synthcue.com',
			required: true,
			description: 'SynthCue API base URL (default: https://api.synthcue.com)',
		},
	];

	authenticate: IAuthenticateGeneric = {
		type: 'generic',
		properties: {
			headers: {
				Authorization: '=Bearer {{$credentials.apiKey}}',
			},
		},
	};

	test: ICredentialTestRequest = {
		request: {
			baseURL: '={{$credentials.baseUrl}}',
			url: '/v1/balance',
			method: 'GET',
		},
	};
}
