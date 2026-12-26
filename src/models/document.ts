import mongoose = require('mongoose');
const Schema = mongoose.Schema
const ObjectId = Schema.Types.ObjectId


const reviewSchema = new Schema({
  team: {type: ObjectId, ref: 'Team', index: true},
  competition: {type: ObjectId, ref: 'Competition', index: true},
  reviewer: {type: ObjectId, ref: 'User', index: true},
  name: {type: String, default: ''},
  comments: {type: Map, of: String}
})
reviewSchema.index({ team: 1, competition: 1, reviewer: 1}, { unique: true });


export const review = mongoose.model('review', reviewSchema)
export type ReviewData = mongoose.InferSchemaType<typeof reviewSchema>;
export type ReviewDocument = mongoose.HydratedDocument<ReviewData>;


/** Mongoose model {@link http://mongoosejs.com/docs/models.html} */
