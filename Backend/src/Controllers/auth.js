const User = require('../models/users');
const { generateToken } = require('../middlewares/auth');

const formatUser = (user) => ({
  id: user._id,
  name: user.name,
  email: user.email,
  role: user.role,
  createdAt: user.createdAt,
  updatedAt: user.updatedAt,
});

 exports.signup = async (req, res) => {
  try {
    const { email, password, name } = req.body;

    if (!name || !email || !password) {
      return res.status(400).json({ error: 'Name, email, and password are required' });
    }

    const normalizedEmail = email.toLowerCase().trim();
    const existingUser = await User.findOne({ email: normalizedEmail });
    if (existingUser) {
      return res.status(409).json({ error: 'Email is already registered' });
    }

    const user = await User.create({
      name: name.trim(),
      email: normalizedEmail,
      passwordHash: password,
    });

    //const token = generateToken(user);

    return res.status(201).json({
       statuscode: 201,
       success: true,
       message: 'User created successfully'
    });
  } catch (err) {
    if (err.code === 11000) {
      return res.status(409).json({ error: 'Email is already registered' });
    }
    return res.status(500).json({ error: 'Failed to create user' });
  }
};

 exports.login = async (req, res) => {
  try {
    const { email, password } = req.body;

    if (!email || !password) {
      return res.status(400).json({ error: 'Email and password are required' });
    }

    const normalizedEmail = email.toLowerCase().trim();
    const user = await User.findOne({ email: normalizedEmail });
    if (!user) {
      return res.status(401).json({ error: 'Invalid email or password' });
    }

    const isMatch = await user.comparePassword(password);
    if (!isMatch) {
      return res.status(401).json({ error: 'Invalid email or password' });
    }

    const token = generateToken(user);

    return res.status(200).json({
      success: true,
      statuscode: 200,
      message: 'User logged in successfully',
      token: token
    });
  } catch (err) {
    return res.status(500).json({ error: 'Failed to login' });
  }
};

exports.userprofile = async (req,res) =>{
    try{
        const id = req.user._id;
        const user = await User.findById(id);
        if(!user){
            return res.status(404).json({ error: 'User not found' });
        }
        return res.status(200).json({
            success: true,
            statuscode: 200,
            message: 'User profile fetched successfully',
            data: formatUser(user)
        });

    }catch(error){
        return res.status(500).json({
            success: false,
            statuscode: 500,
            message: 'Internal Server Error,failed to  get user data'
        })
    }
}

//module.exports = { signup, login, userprofile };
