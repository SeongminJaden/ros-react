import React, { useState } from 'react';

function InputForm() {
  const [inputValue, setInputValue] = useState('');  // 입력값 상태 관리
  const [response, setResponse] = useState(''); // 서버 응답을 저장할 상태

  // 입력값 변경 시 처리
  const handleInputChange = (event) => {
    setInputValue(event.target.value);
  };

  // 버튼 클릭 시 입력값을 FastAPI 서버로 전송하고 응답 받기
  const handleButtonClick = async () => {
    console.log('입력값:', inputValue);

    try {
      const res = await fetch('http://127.0.0.1:8000/chatgpt', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ prompt: inputValue }),  // 입력값을 prompt 필드로 전송
      });

      if (!res.ok) {
        throw new Error('서버 오류');
      }

      const data = await res.json();
      setResponse(data.message);  // 서버 응답을 상태에 저장
    } catch (error) {
      console.error('Error:', error);
    }
  };

  return (
    <div>
      <h2>ChatGPT와 연동하기</h2>
      <input
        type="text"
        value={inputValue}
        onChange={handleInputChange}
        placeholder="ChatGPT에 질문을 입력하세요"
        style={{ padding: '10px', fontSize: '16px', marginBottom: '10px' }}
      />
      <button
        onClick={handleButtonClick}
        style={{
          padding: '10px 20px',
          fontSize: '16px',
          backgroundColor: '#4CAF50',
          color: 'white',
          border: 'none',
          cursor: 'pointer',
        }}
      >
        전송
      </button>

      {/* 서버에서 받은 응답 출력 */}
      {response && (
        <div>
          <h3>ChatGPT 응답:</h3>
          <p>{response}</p>
        </div>
      )}
    </div>
  );
}

export default InputForm;
