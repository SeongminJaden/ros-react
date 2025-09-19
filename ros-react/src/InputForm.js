import React, { useState } from 'react';

function InputForm() {
  const [inputValue, setInputValue] = useState('');  // 입력값 상태 관리
  const [response, setResponse] = useState('');      // 서버 응답 상태 관리

  // 입력값 변경 시 처리
  const handleInputChange = (event) => {
    setInputValue(event.target.value);
  };

  // 버튼 클릭 시 FastAPI 서버에 요청
  const handleButtonClick = async () => {
    console.log('입력값:', inputValue);

    try {
      const res = await fetch('http://127.0.0.1:8000/chatgpt', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ prompt: inputValue }),
      });

      const data = await res.json(); // 응답 본문 파싱

      if (!res.ok) {
        // 상태코드가 200이 아닌 경우도 메시지를 출력
        console.warn('서버 오류 응답:', data);
        setResponse(data.message || '오류 발생');
        return;
      }

      // 정상 응답 처리
      console.log('서버 응답:', data);
      setResponse(data.message);

    } catch (error) {
      console.error('네트워크 오류:', error);
      setResponse('요청 실패: ' + error.message);
    }
  };

  return (
    <div style={{ maxWidth: '500px', margin: '0 auto' }}>
      <h2>ChatGPT와 연동하기</h2>

      <input
        type="text"
        value={inputValue}
        onChange={handleInputChange}
        placeholder="ChatGPT에 질문을 입력하세요"
        style={{
          width: '100%',
          padding: '10px',
          fontSize: '16px',
          marginBottom: '10px',
          boxSizing: 'border-box'
        }}
      />

      <button
        onClick={handleButtonClick}
        style={{
          width: '100%',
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

      {/* 서버 응답 표시 */}
      <div style={{ marginTop: '20px', backgroundColor: '#f2f2f2', padding: '15px', borderRadius: '8px' }}>
        <h3>ChatGPT 응답:</h3>
        <p style={{ whiteSpace: 'pre-wrap' }}>
          {response || '응답 대기 중...'}
        </p>
      </div>
    </div>
  );
}

export default InputForm;
