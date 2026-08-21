import { Request, Response } from 'express';
import { ProductGroup } from '../models/index.js';

export const getProductGroups = async (req: Request, res: Response): Promise<void> => {
  try {
    const groups = await ProductGroup.find()
      .populate('categories', 'name description')
      .sort({ order: 1, name: 1 });
    res.json({ groups });
  } catch (error) {
    res.status(500).json({ message: 'Server error', error: (error as Error).message });
  }
};

export const createProductGroup = async (req: Request, res: Response): Promise<void> => {
  try {
    const { name, description, categories, order } = req.body;
    const group = await ProductGroup.create({ name, description, categories: categories || [], order: order || 0 });
    await group.populate('categories', 'name description');
    res.status(201).json(group);
  } catch (error) {
    res.status(500).json({ message: 'Server error', error: (error as Error).message });
  }
};

export const updateProductGroup = async (req: Request, res: Response): Promise<void> => {
  try {
    const group = await ProductGroup.findByIdAndUpdate(
      req.params.id,
      req.body,
      { new: true, runValidators: true }
    ).populate('categories', 'name description');
    if (!group) {
      res.status(404).json({ message: 'Group not found' });
      return;
    }
    res.json(group);
  } catch (error) {
    res.status(500).json({ message: 'Server error', error: (error as Error).message });
  }
};

export const deleteProductGroup = async (req: Request, res: Response): Promise<void> => {
  try {
    const group = await ProductGroup.findByIdAndDelete(req.params.id);
    if (!group) {
      res.status(404).json({ message: 'Group not found' });
      return;
    }
    res.json({ message: 'Group deleted' });
  } catch (error) {
    res.status(500).json({ message: 'Server error', error: (error as Error).message });
  }
};
