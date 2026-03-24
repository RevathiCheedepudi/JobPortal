import React, { useEffect, useState, useContext } from "react";
import axios from "axios";
import toast from "react-hot-toast";
import { Context } from "../main";

const Notifications = () => {

  const [notifications, setNotifications] = useState([]);
  const { isAuthorized } = useContext(Context);

  useEffect(() => {

    const fetchNotifications = async () => {

      try {

        const res = await axios.get(
          "http://localhost:4000/api/v1/notification/getall",
          { withCredentials: true }
        );

        setNotifications(res.data.notifications);

      } catch (error) {

        toast.error("Failed to load notifications");

      }
    };

    if (isAuthorized) {
      fetchNotifications();
    }

  }, [isAuthorized]);

  return (
    <section className="page notifications">

      <div className="container">

        <h1>🔔 Notifications</h1>

        {notifications.length === 0 ? (
          <p>No notifications found</p>
        ) : (

          notifications.map((item) => (
            <div
              key={item._id}
              style={{
                padding: "15px",
                margin: "10px 0",
                border: "1px solid #ddd",
                borderRadius: "8px",
                background: "#f9f9f9"
              }}
            >

              <p>{item.message}</p>

            </div>
          ))

        )}

      </div>

    </section>
  );
};

export default Notifications;