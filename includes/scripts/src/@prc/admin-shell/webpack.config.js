const defaultConfig = require('../../../../../../../packages');

module.exports = {
	...defaultConfig,
	context: __dirname,
	entry: { index: './index.ts' },
	output: {
		...defaultConfig.output,
		path: __dirname + '/../../../build/@prc/admin-shell',
		library: { name: 'prcAdminShell', type: 'window' },
	},
};
