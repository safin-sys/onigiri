import { ensureJitendexImported, tokenizeAndLookup } from '../utils/dictionary/jitendex';

async function main() {
    const text = '冬至 カピバラも「ゆず」のお風呂でリラックス';

    console.log(text);
    try {
        await ensureJitendexImported(browser.runtime.getURL('/jitendex-yomitan.zip'));

        const results = await tokenizeAndLookup(text);
        const output = results
            .filter((r) => r.token.surface.trim().length > 0)
            .map((r) => ({
                entry: r.token.surface,
                meanings: r.glosses,
            }));

        console.log(output);
    } catch (err) {
        console.error('Failed to tokenize or lookup Japanese text:', err);
    }
}

export default defineBackground(() => {
    void main();
});
