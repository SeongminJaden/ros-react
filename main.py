from fastapi import FastAPI, HTTPException
from pydantic import BaseModel
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from transformers import GPT2LMHeadModel, GPT2Tokenizer
import rclpy
from rclpy.node import Node
from action_msgs.msg import GoalStatus
from nav2_msgs.action import NavigateToPose
from rclpy.action import ActionClient
from geometry_msgs.msg import PoseStamped
import os
from dotenv import load_dotenv
import openai
load_dotenv()
# FastAPI 인스턴스 생성
app = FastAPI()

# CORS 설정
origins = [
    "http://localhost:3000",  # React 앱이 실행되는 주소
    "http://127.0.0.1:3000",  # React 앱이 실행되는 주소 (혹은 필요에 따라 추가)
]

app.add_middleware(
    CORSMiddleware,
    allow_origins=origins,  # 허용할 origin 목록
    allow_credentials=True,
    allow_methods=["*"],  # 모든 HTTP 메소드 허용
    allow_headers=["*"],  # 모든 헤더 허용
)

# 좌표를 받기 위한 모델 정의
class Coordinates(BaseModel):
    x: float
    y: float

# GPT 메시지 모델
class GPTRequest(BaseModel):
    prompt: str

openai.api_key = os.getenv("OPENAI_API_KEY")
# ROS2 관련 설정
class NavigateToPoseClient(Node):
    def __init__(self):
        super().__init__('navigate_to_pose_client')
        self._client = ActionClient(self, NavigateToPose, 'navigate_to_pose')
        self._goal_future = None

    def send_goal(self, x: float, y: float):
        goal_msg = NavigateToPose.Goal()
        
        # 목표 위치 설정
        goal_msg.pose.header.frame_id = "map"  # "map" 또는 사용 중인 다른 프레임 이름
        goal_msg.pose.pose.position.x = x
        goal_msg.pose.pose.position.y = y
        goal_msg.pose.pose.orientation.w = 1.0  # 목표 방향 (로봇의 방향 설정)

        # Goal 전송
        self._client.wait_for_server()
        self._goal_future = self._client.send_goal_async(goal_msg)
        
        # 비동기 콜백 설정
        self._goal_future.add_done_callback(self.goal_response_callback)

    def goal_response_callback(self, future):
        result = future.result()
        if result.accepted:
            self.get_logger().info(f"Goal accepted! Target position: X={result.goal_pose.pose.position.x}, Y={result.goal_pose.pose.position.y}")
        else:
            self.get_logger().warn(f"Goal rejected! Target position: X={result.goal_pose.pose.position.x}, Y={result.goal_pose.pose.position.y}")

# 좌표를 받는 POST 엔드포인트
@app.post("/coordinates")
async def receive_coordinates(coords: Coordinates):
    try:
        # ROS2 초기화
        rclpy.init()

        # ROS2 Action 클라이언트 생성
        nav_to_pose_client = NavigateToPoseClient()

        # 목표 좌표를 Nav2로 전송
        nav_to_pose_client.send_goal(coords.x, coords.y)

        # ROS2 노드 실행 (목표를 보내고 응답을 받을 때까지 기다림)
        rclpy.spin_once(nav_to_pose_client)

        # goal_future가 완료될 때까지 기다림
        if nav_to_pose_client._goal_future.done():
            result = nav_to_pose_client._goal_future.result()
            if result.accepted:
                # 성공적인 목표 수락 시
                return JSONResponse(
                    content={"message": "목표를 성공적으로 Nav2로 전송하였습니다.", "coordinates": {"x": coords.x, "y": coords.y}},
                    status_code=200
                )
            else:
                # 목표 거부 시
                return JSONResponse(
                    content={"message": "목표가 거부되었습니다. 다시 시도해 주세요.", "coordinates": {"x": coords.x, "y": coords.y}},
                    status_code=400
                )
        else:
            return JSONResponse(
                content={"message": "목표 전송에 실패했습니다. 다시 시도해 주세요."},
                status_code=500
            )

    except Exception as e:
        # 예외 발생 시 응답
        return JSONResponse(
            content={"message": f"좌표 전송 실패: {str(e)}"},
            status_code=500
        )


# Hugging Face GPT-2 엔드포인트 추가
@app.post("/chatgpt")
async def chatgpt_response(gpt_request: GPTRequest):
    try:
        # 1. GPT에게 장소명만 추출 요청
        system_prompt = "사용자의 요청에서 장소명만 한 단어로 추출해서 그대로 출력해줘. 예: '구역1로 가줘' → '구역1'"
        response = openai.ChatCompletion.create(
            model="gpt-3.5-turbo",
            messages=[
                {"role": "system", "content": system_prompt},
                {"role": "user", "content": gpt_request.prompt}
            ],
            temperature=0,
            max_tokens=10
        )

        location_name = response.choices[0].message["content"].strip().replace('"', '')

        # 2. map.json에서 좌표 찾기
        with open("map.json", "r", encoding="utf-8") as f:
            map_data = json.load(f)

        if location_name not in map_data:
            return JSONResponse(
                content={"message": f"'{location_name}'은(는) 지도에 없는 장소입니다."},
                status_code=404
            )

        coords = map_data[location_name]
        x, y = coords["x"], coords["y"]

        # 3. ROS2에 좌표 전송
        rclpy.init()
        nav_to_pose_client = NavigateToPoseClient()
        nav_to_pose_client.send_goal(x, y)
        rclpy.spin_once(nav_to_pose_client)

        if nav_to_pose_client._goal_future.done():
            result = nav_to_pose_client._goal_future.result()
            if result.accepted:
                return JSONResponse(
                    content={
                        "message": f"{location_name}로 이동 명령을 보냈습니다.",
                        "coordinates": coords
                    },
                    status_code=200
                )
            else:
                return JSONResponse(
                    content={
                        "message": f"{location_name}로 이동 명령이 거부되었습니다.",
                        "coordinates": coords
                    },
                    status_code=400
                )

        else:
            return JSONResponse(
                content={"message": "ROS2 목표 전송 실패"},
                status_code=500
            )

    except Exception as e:
        print(f"Error: {e}")
        return JSONResponse(
            content={"message": f"좌표 추출 또는 전송 실패: {str(e)}"},
            status_code=500
        )

