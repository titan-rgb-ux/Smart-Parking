const { exec } = require("child_process");

exports.predictSlot = async (req, res) => {
  try {

    const command =
      "python ../ml/predict.py 10 15 6 0 0 0 1 66";

    exec(command, (error, stdout, stderr) => {

      if (error) {
        return res.status(500).json({
          error: error.message
        });
      }

      res.json({
        result: stdout
      });

    });

  } catch (err) {

    res.status(500).json({
      error: err.message
    });

  }
};