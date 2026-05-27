const ENDPOINT = 'https://dashscope.aliyuncs.com/compatible-mode/v1/chat/completions';

async function callDashScope({ imageBase64, prompt, apiKey, httpClient }) {
  const body = {
    model: 'qwen-vl-plus',
    messages: [
      {
        role: 'user',
        content: [
          { type: 'text', text: prompt },
          { type: 'image_url', image_url: { url: `data:image/jpeg;base64,${imageBase64}` } }
        ]
      }
    ]
  };

  const response = await httpClient.post(ENDPOINT, body, {
    headers: {
      Authorization: `Bearer ${apiKey}`,
      'Content-Type': 'application/json'
    },
    timeout: 50000
  });

  const content = response?.data?.choices?.[0]?.message?.content;
  if (typeof content !== 'string') {
    throw new Error('DashScope 响应结构异常 (invalid response shape)');
  }
  return content;
}

module.exports = { callDashScope };
