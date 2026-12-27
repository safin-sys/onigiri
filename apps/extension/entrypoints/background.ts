import { tokenizeJapanese } from '@/utils/tokenizer';

const main = async () => {
    const text = '冬至 カピバラも「ゆず」のお風呂でリラックス';

    console.log('Original Japanese text:', text);

    try {
        const tokens = await tokenizeJapanese(text);
        console.log('Tokenized Japanese text:', tokens.map(token => (token.baseForm || token.surface)));
    } catch (err) {
        console.error('Failed to tokenize Japanese text:', err);
    }
}

export default defineBackground(() => {
    void main();
});