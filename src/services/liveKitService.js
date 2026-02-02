import api from "./api";

class LiveKitService {
  constructor() {
    this.API_BASE_URL = "http://localhost:8000/api/v1";
  }

  // Get headers for API calls
  getHeaders(jwtToken) {
    return {
      "Content-Type": "application/json",
      Authorization: `Bearer ${jwtToken}`,
    };
  }

  // Start a new call or join existing call
  async startCall(jwtToken, chatHeadId, callType = "video") {
    try {
      // First, check if there's an existing active call for this chatHeadId
      try {
        const historyResponse = await fetch(
          `${this.API_BASE_URL}/call/history/${chatHeadId}`,
          {
            method: "GET",
            headers: this.getHeaders(jwtToken),
          }
        );

        const historyData = await historyResponse.json();
        if (
          historyData.success &&
          historyData.data &&
          historyData.data.length > 0
        ) {
          // Find active call
          const activeCall = historyData.data.find(
            (call) =>
              call.callStatus === "active" || call.callStatus === "ongoing"
          );

          if (activeCall) {
            return await this.joinCall(jwtToken, activeCall._id);
          }
        }
      } catch (historyError) {
        // No call history or error checking history, starting new call
      }

      // Start new call if no active call exists
      const response = await fetch(`${this.API_BASE_URL}/call/startCall`, {
        method: "POST",
        headers: this.getHeaders(jwtToken),
        body: JSON.stringify({
          chatHeadId: chatHeadId,
          callType: callType,
        }),
      });

      const data = await response.json();
      if (data.success) {
        return {
          token: data.data.token,
          liveKitUrl: data.data.liveKitUrl,
          callId: data.data.call._id,
          call: data.data.call,
          isNewCall: true,
        };
      } else {
        throw new Error(data.message || "Failed to start call");
      }
    } catch (error) {
      throw error;
    }
  }

  // Join existing call
  async joinCall(jwtToken, callId) {
    try {
      const response = await fetch(
        `${this.API_BASE_URL}/call/joinCall/${callId}`,
        {
          method: "POST",
          headers: this.getHeaders(jwtToken),
        }
      );

      const data = await response.json();
      if (data.success) {
        return {
          token: data.data.token,
          liveKitUrl: data.data.liveKitUrl,
          callId: callId,
          call: data.data.call,
          isJoiningCall: true,
        };
      } else {
        throw new Error(data.message || "Failed to join call");
      }
    } catch (error) {
      throw error;
    }
  }

  // Leave call
  async leaveCall(jwtToken, callId) {
    try {
      const response = await fetch(
        `${this.API_BASE_URL}/call/leaveCall/${callId}`,
        {
          method: "POST",
          headers: this.getHeaders(jwtToken),
        }
      );

      const data = await response.json();
      return data;
    } catch (error) {
      throw error;
    }
  }

  // End call
  async endCall(jwtToken, callId) {
    try {
      const response = await fetch(
        `${this.API_BASE_URL}/call/endCall/${callId}`,
        {
          method: "POST",
          headers: this.getHeaders(jwtToken),
        }
      );

      const data = await response.json();
      return data;
    } catch (error) {
      throw error;
    }
  }

  // Add people to call
  async addPeopleToCall(jwtToken, callId, userIds) {
    try {
      const response = await fetch(`${this.API_BASE_URL}/call/addPeople`, {
        method: "POST",
        headers: this.getHeaders(jwtToken),
        body: JSON.stringify({
          callId: callId,
          userIds: userIds,
        }),
      });

      const data = await response.json();
      if (data.success) {
        return data;
      } else {
        throw new Error(data.message || "Failed to add people to call");
      }
    } catch (error) {
      throw error;
    }
  }

  // Create meeting
  async createMeeting(jwtToken, title, description = "", invitees = []) {
    try {
      const response = await fetch(`${this.API_BASE_URL}/meeting/alwaysOn`, {
        method: "POST",
        headers: this.getHeaders(jwtToken),
        body: JSON.stringify({
          title: title,
          description: description,
          invitees: invitees,
        }),
      });

      const data = await response.json();
      if (data.success) {
        return {
          meetingId: data.data.meetingId,
          meeting: data.data,
        };
      } else {
        throw new Error(data.message || "Failed to create meeting");
      }
    } catch (error) {
      throw error;
    }
  }

  // Join meeting
  async joinMeeting(jwtToken, meetingId) {
    try {
      const response = await fetch(
        `${this.API_BASE_URL}/meeting/join/${meetingId}`,
        {
          method: "POST",
          headers: this.getHeaders(jwtToken),
        }
      );

      const data = await response.json();
      if (data.success) {
        return {
          token: data.data.token,
          liveKitUrl: data.data.liveKitUrl,
          meeting: data.data,
        };
      } else {
        throw new Error(data.message || "Failed to join meeting");
      }
    } catch (error) {
      throw error;
    }
  }

  // Get call details
  async getCallDetails(jwtToken, callId) {
    try {
      const response = await fetch(
        `${this.API_BASE_URL}/call/details/${callId}`,
        {
          method: "GET",
          headers: this.getHeaders(jwtToken),
        }
      );

      const data = await response.json();
      if (data.success) {
        return data.data;
      } else {
        throw new Error(data.message || "Failed to get call details");
      }
    } catch (error) {
      throw error;
    }
  }

  // Get call history
  async getCallHistory(jwtToken, chatHeadId) {
    try {
      const response = await fetch(
        `${this.API_BASE_URL}/call/history/${chatHeadId}`,
        {
          method: "GET",
          headers: this.getHeaders(jwtToken),
        }
      );

      const data = await response.json();
      if (data.success) {
        return data.data;
      } else {
        throw new Error(data.message || "Failed to get call history");
      }
    } catch (error) {
      throw error;
    }
  }
}

const liveKitService = new LiveKitService();
export default liveKitService;
