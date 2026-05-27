const { callDashScope } = require('../lib/dashscope');

describe('callDashScope', () => {
  test('正确构造请求并返回模型输出', async () => {
    let captured;
    const httpClient = {
      post: async (url, body, config) => {
        captured = { url, body, config };
        return {
          data: {
            choices: [{ message: { content: '[]' } }]
          }
        };
      }
    };

    const result = await callDashScope({
      imageBase64: 'iVBORw0KGgo=',
      prompt: 'test prompt',
      apiKey: 'sk-test',
      httpClient
    });

    expect(result).toBe('[]');
    expect(captured.url).toMatch(/dashscope.aliyuncs.com/);
    expect(captured.config.headers.Authorization).toBe('Bearer sk-test');
    expect(captured.body.model).toBe('qwen-vl-plus');
    const userMsg = captured.body.messages.find(m => m.role === 'user');
    expect(userMsg.content).toEqual(expect.arrayContaining([
      expect.objectContaining({ type: 'text', text: 'test prompt' }),
      expect.objectContaining({ type: 'image_url' })
    ]));
  });

  test('HTTP 错误抛出', async () => {
    const httpClient = {
      post: async () => { throw new Error('Network error'); }
    };
    await expect(callDashScope({
      imageBase64: 'x', prompt: 'p', apiKey: 'k', httpClient
    })).rejects.toThrow();
  });

  test('响应结构缺失 choices 抛错', async () => {
    const httpClient = {
      post: async () => ({ data: {} })
    };
    await expect(callDashScope({
      imageBase64: 'x', prompt: 'p', apiKey: 'k', httpClient
    })).rejects.toThrow(/响应|response/i);
  });
});
