import React, { useEffect, useState } from "react";
import { Chart as ChartJS } from "chart.js/auto";
import { Bar } from "react-chartjs-2";
import { lineChartNoGridNoLegend } from "@common/configurations";
import axios from "axios";
import { URL } from "@common/api";
import { config } from "@common/configurations";

const RevenueChart = ({ numberOfDates }) => {
  const [totalSales, setTotalSales] = useState("");
  const [data, setData] = useState([]);
  const [labels, setLabels] = useState([]);
  const [profits, setProfits] = useState([]);

  useEffect(() => {
    const loadData = async () => {
      const { data } = await axios.get(
        `${URL}/admin/revenue-report${
          numberOfDates ? `?numberOfDates=${numberOfDates}` : ``
        }`,
        config
      );

      if (data) {
        setTotalSales(data.salesSum.totalSales);
        const arr = data.eachDayData.map((item) => item.totalSum);
        const labelArray = data.eachDayData.map((item) => item._id);
        const profitsArray = data.eachDayData.map((item) => item.totalMarkup);
        setData(arr);
        setLabels(labelArray);
        setProfits(profitsArray);
      }
    };
    loadData();
  }, [numberOfDates]);

  // Keep chart labels and grid lines legible on the PITBULL dark admin surface.
  const options = {
    ...lineChartNoGridNoLegend,
    plugins: {
      ...(lineChartNoGridNoLegend.plugins || {}),
      legend: { display: false },
      tooltip: {
        backgroundColor: "#171b14",
        titleColor: "#f3f5ed",
        bodyColor: "#d7ddce",
        borderColor: "rgba(163,255,18,0.24)",
        borderWidth: 1,
      },
    },
    scales: {
      x: {
        ...(lineChartNoGridNoLegend.scales?.x || {}),
        ticks: { color: "#a3aa98" },
        grid: { color: "rgba(225,235,214,0.08)" },
      },
      y: {
        ...(lineChartNoGridNoLegend.scales?.y || {}),
        ticks: { color: "#a3aa98" },
        grid: { color: "rgba(225,235,214,0.08)" },
      },
    },
  };

  return (
    <div className="bg-white px-5 pt-5 pb-20 rounded-md w-full lg:w-2/3 h-80 text-gray-900">
      <div className="flex items-center justify-between">
        <h1 className="text-lg font-bold">Revenue (AED orders)</h1>
        <p className="mb-2 text-right text-xl font-semibold">⃃ {totalSales || 0}</p>
      </div>
      <Bar
        data={{
          labels: labels,
          datasets: [
            {
              label: "Revenue",
              data: data,
              backgroundColor: "#a3ff12",
              borderColor: "#a3ff12",
              borderWidth: 1,
              borderRadius: 3,
            },
            {
              label: "Profit",
              data: profits,
              backgroundColor: "#52613a",
              borderColor: "#52613a",
              borderWidth: 1,
              borderRadius: 3,
            },
          ],
        }}
        options={options}
      />
    </div>
  );
};

export default RevenueChart;
