import React, { useState, useEffect, useRef } from 'react';
import yaml from 'js-yaml';

function PGMViewer() {
  const [mapMetaData, setMapMetaData] = useState(null);
  const [imageLoaded, setImageLoaded] = useState(false);
  const imgRef = useRef(null);

  useEffect(() => {
    // .yaml 파일 로드 (public/map.yaml)
    fetch('/map.yaml')
      .then((res) => res.text()) // 텍스트 파일로 읽어들임
      .then((yamlText) => {
        try {
          const data = yaml.load(yamlText); // YAML을 파싱하여 맵 메타데이터 가져오기
          setMapMetaData(data);
        } catch (e) {
          console.error("YAML 파일 파싱 오류:", e);
        }
      });
  }, []); // 컴포넌트가 처음 마운트될 때만 실행

  // 맵 클릭 시 좌표 출력 및 서버로 전송
  const handleClick = (event) => {
      if (!mapMetaData || !imageLoaded) return;

      const rect = imgRef.current.getBoundingClientRect();
      const x = event.clientX - rect.left; // 클릭된 X 좌표
      const y = event.clientY - rect.top;  // 클릭된 Y 좌표

      console.log(`클릭된 좌표: X=${x}, Y=${y}`);

      // 이미지 해상도 및 원점 정보로 실세계 좌표 계산
      const resolution = mapMetaData.resolution;  // 0.05 (5cm per pixel)
      const origin = mapMetaData.origin;          // [-1.21, -2.4, 0]

      // 원점을 기준으로 맵의 픽셀 좌표와 실세계 좌표 간의 변환
      const worldX = (x * resolution) + origin[0];
      const worldY = (y * resolution) + origin[1];

      console.log(`실제 맵 좌표: (${worldX.toFixed(2)}, ${worldY.toFixed(2)}) 미터`);

      // 좌표값을 FastAPI 서버로 전송
      sendCoordinatesToAPI(worldX, worldY);
  };

  // 좌표값을 서버에 전송하는 함수
  const sendCoordinatesToAPI = async (x, y) => {
    try {
      const response = await fetch('http://127.0.0.1:8000/coordinates', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ x, y }),
      });
      
      if (!response.ok) {
        throw new Error('좌표 전송 오류');
      }

      const data = await response.json();
      console.log('좌표 전송 성공:', data);
    } catch (error) {
      console.error('좌표 전송 실패:', error);
    }
  };

  // 이미지 로드 시 상태 변경
  const onImageLoad = () => {
    setImageLoaded(true);
  };

  return (
    <div>
      <h1>PGM 맵 뷰어</h1>
      
      {mapMetaData ? (
        <div>
          {/* 이미지 URL에 쿼리 파라미터 추가 */}
          <img
            ref={imgRef}
            src={`/map.png?cache_buster=${new Date().getTime()}`}  // 쿼리 파라미터 추가로 캐시 우회
            alt="PGM 이미지"
            onClick={handleClick}
            onLoad={onImageLoad}
            style={{
              cursor: 'crosshair',
              maxWidth: '100%',
              height: 'auto',   // 비율 유지
              display: 'block', // 블록 요소로 설정
              margin: '0 auto', // 가운데 정렬
              backgroundColor: 'transparent', // 배경색이 있으면 이미지가 안 보일 수 있음
            }}
          />
        </div>
      ) : (
        <p>맵 데이터를 로딩 중...</p>
      )}

      {!mapMetaData && <p>맵 메타데이터를 로딩 중입니다...</p>}
    </div>
  );
}

export default PGMViewer;
