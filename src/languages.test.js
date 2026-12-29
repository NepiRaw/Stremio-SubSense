'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { parseConfig } = require('./config');
const {
    getDisplayName, mapStremioToWyzie, sameLanguage, toCanonical, toSubdlCode, toSubsourceCode
} = require('./languages');
const { buildEntries, prioritizeByLanguage } = require('./utils/format');
const WyzieProvider = require('./providers/WyzieProvider');
const SubDLProvider = require('./providers/SubDLProvider');
const SubSourceProvider = require('./providers/SubSourceProvider');

test('Portuguese preferences survive config parsing as distinct tags', () => {
    const config = parseConfig({ languages: ['por', 'pt-pt', 'pt-BR', 'pt'] });
    assert.deepEqual(config.languages, ['pt', 'pt-PT', 'pt-BR']);
    assert.equal(getDisplayName('pt-PT'), 'Portuguese (Portugal)');
    assert.equal(getDisplayName('por'), 'Portuguese');
    assert.equal(mapStremioToWyzie('pt-BR'), 'pt');
    assert.equal(mapStremioToWyzie('pt-PT'), 'pt');
    assert.equal(toSubdlCode('pt-BR'), 'BR_PT');
    assert.equal(toSubdlCode('pt-PT'), 'PT');
    assert.equal(toSubsourceCode('pt-BR'), 'brazilian_portuguese');
});

test('providers keep Brazilian tags through selection and Stremio formatting', () => {
    const rows = [
        new WyzieProvider()._normalizeResult({ lang: 'pt-br', url: 'https://example.org/1.srt' }),
        new SubDLProvider()._toSubtitleResult({ language: 'BR_PT', url: '2.zip' }, {}),
        new SubSourceProvider()._toSubtitleResult({ language: 'brazilian_portuguese', subtitleId: 3 }, {})
    ];
    assert.deepEqual(rows.map(row => row.language), ['pt-BR', 'pt-BR', 'pt-BR']);
    assert.deepEqual(buildEntries(rows).map(row => row.lang), ['pt-BR', 'pt-BR', 'pt-BR']);
    assert.deepEqual(prioritizeByLanguage(rows, ['pt', 'pt-PT']).subtitles, []);
    assert.equal(prioritizeByLanguage(rows, ['pt-BR']).subtitles.length, 3);
});

test('generic Portuguese retains Portugal results without relabelling unknown regions', () => {
    const wyzie = new WyzieProvider();
    const rows = ['pt-BR', 'pt-PT', 'por', 'en-US'].map((lang, i) =>
        wyzie._normalizeResult({ lang, url: `https://example.org/${i}.srt`, downloadCount: 100 - i }));
    const selected = (languages, limit) => buildEntries(prioritizeByLanguage(rows, languages, limit).subtitles)
        .map(row => row.lang);
    assert.deepEqual(selected(['pt']), ['por', 'pt-PT']);
    assert.deepEqual(selected(['pt-PT']), ['pt-PT']);
    assert.deepEqual(selected(['pt-BR']), ['pt-BR']);
    assert.deepEqual(selected(['pt', 'pt-BR', 'pt-PT'], 1), ['por', 'pt-BR', 'pt-PT']);
    assert.deepEqual(selected(['eng']), ['eng']);
});

test('language matching on cached entries agrees with provider selection', () => {
    for (const alias of ['pt-BR', 'pt_BR', 'pb', 'pob', 'BR_PT', 'brazilian_portuguese']) {
        assert.equal(toCanonical(alias), 'pt-BR');
        assert.equal(sameLanguage('pt', alias), false);
        assert.equal(sameLanguage('pt-PT', alias), false);
        assert.equal(sameLanguage('pt-BR', alias), true);
    }
    assert.equal(sameLanguage('pt', 'por'), true);
    assert.equal(sameLanguage('pt', 'pt-PT'), true);
    assert.equal(sameLanguage('pt-PT', 'por'), false);
    assert.equal(sameLanguage('pt-BR', 'por'), false);
});
